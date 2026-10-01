import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import {
  getPatients,
  searchPatients,
  createPatient,
  updatePatient,
  deletePatient,
  getPatientPhoto,
} from "../../api/patientApi";
import PatientFormModal from "./PatientFormModal";
import { getErrorMessage } from "../../utils/getErrorMessage";
// Styles come from the shared src/styles/common.css, imported once in main.jsx —
// no page-specific stylesheet needed here.

/**
 * Always returns an array, no matter what the API actually sent back —
 * a plain array, an envelope like { success, message, data: [...], executionTimeMs },
 * { patients: [...] }, null, or a single object.
 */
function toArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.data)) return payload.data;
  if (payload && Array.isArray(payload.patients)) return payload.patients;
  if (payload && Array.isArray(payload.items)) return payload.items;
  return [];
}

/**
 * The API wraps every single-object response in { success, message, data,
 * executionTimeMs }. This unwraps that envelope to get the actual patient
 * object, while still tolerating an API that returns the patient directly.
 */
function unwrapPatient(payload) {
  if (!payload) return null;
  if (payload.patientId) return payload; // already unwrapped
  if (payload.data && payload.data.patientId) return payload.data; // envelope
  return payload.data || payload;
}

/**
 * Unwraps the photo endpoint's response, which may come back as
 * { success, data: { patientId, photoFileName, photoFilePath }, executionTimeMs }
 * or as the bare DTO { patientId, photoFileName, photoFilePath }.
 * Returns "" (never null/undefined) so it's safe to store directly in the
 * photo cache and use as a "checked, no photo" marker.
 */
function unwrapPhoto(payload) {
  if (!payload) return "";
  const d = payload.data && typeof payload.data === "object" ? payload.data : payload;
  return d.photoFilePath || "";
}

function calcAge(dob) {
  if (!dob) return "—";
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return "—";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

function initials(first, last) {
  return `${(first || "?")[0] || ""}${(last || "")[0] || ""}`.toUpperCase();
}

function statusBadgeClass(status) {
  if (status === "Active") return "badge-success";
  if (status === "Inactive") return "badge-warning";
  if (status === "Deceased") return "badge-danger";
  return "badge-muted";
}

// Shows the patient's photo once it has been preloaded in the background,
// and the initials until then (or if the patient has no photo on file).
// Mirrors DoctorAvatar in DoctorRecords.jsx.
function PatientAvatar({ photo, firstName, lastName }) {
  if (photo) {
    const src = photo.startsWith("data:") ? photo : `data:image/jpeg;base64,${photo}`;
    return (
      <div className="app-avatar" style={{ overflow: "hidden", padding: 0 }}>
        <img
          src={src}
          alt=""
          loading="lazy"
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </div>
    );
  }
  return <div className="app-avatar">{initials(firstName, lastName)}</div>;
}

export default function PatientRecords() {
  // Master list — loaded once, used to reset instantly when filters clear.
  const [allPatients, setAllPatients] = useState([]);
  // Currently displayed list — either allPatients or a search result.
  const [patients, setPatients] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [activePatient, setActivePatient] = useState(null);
  const [saving, setSaving] = useState(false);

  // Photos are NOT part of the patient list (they're large blobs, same
  // reasoning as DoctorRecords). They're fetched one patient at a time, in
  // the background, AFTER the list has rendered. photoCache holds
  // { [patientId]: rawPhotoStringOrEmpty } ("" = checked, no photo);
  // `photos` mirrors it in state so the UI re-renders as each one arrives.
  const photoCache = useRef({});
  const [photos, setPhotos] = useState({});

  const loadPatients = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await getPatients();
      const list = toArray(res?.data);
      setAllPatients(list);
      setPatients(list);
    } catch (err) {
      console.error("Could not load patients from API:", err);
      // No demo-data fallback — show an empty list plus a clear error,
      // so it's never ambiguous whether what's on screen is real data.
      setAllPatients([]);
      setPatients([]);
      setLoadError(true);
      Swal.fire({
        icon: "error",
        title: "Couldn't load patients",
        text: getErrorMessage(err, "Could not reach the server. Please try again."),
        confirmButtonColor: "var(--color-primary, #12715A)",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  // Background photo loading. Runs after the list is in state, so the table
  // appears immediately and avatars fill in as each photo arrives. Only
  // patients whose photo isn't cached yet are requested, 3 at a time so the
  // server isn't flooded. Re-runs when allPatients changes (e.g. a new
  // patient was added) and fetches only the missing ones. Mirrors the
  // equivalent effect in DoctorRecords.jsx.
  useEffect(() => {
    if (!allPatients.length) return;

    let cancelled = false;

    const queue = allPatients
      .map((p) => p.patientId)
      .filter((id) => !(id in photoCache.current));

    if (!queue.length) return;

    const worker = async () => {
      while (queue.length && !cancelled) {
        const id = queue.shift();
        try {
          const res = await getPatientPhoto(id);
          photoCache.current[id] = unwrapPhoto(res?.data);
        } catch (err) {
          console.error(`Could not load photo for patient ${id}:`, err);
          photoCache.current[id] = "";
        }
        if (!cancelled) setPhotos({ ...photoCache.current });
      }
    };

    Promise.all([worker(), worker(), worker()]);

    return () => {
      cancelled = true;
    };
  }, [allPatients]);

  // Debounced call to GET /patient/search whenever the search box or
  // status filter changes — same pattern as DoctorRecords' searchDoctors.
  // When every filter is cleared, reset instantly to the cached master
  // list. On a search error, show the real error and fall back to
  // filtering whatever real data is already in allPatients — never to
  // hardcoded/demo data.
  useEffect(() => {
    const hasQuery = searchTerm.trim() || statusFilter;

    if (!hasQuery) {
      setPatients(allPatients);
      setLoadError(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await searchPatients(searchTerm.trim(), statusFilter);
        setPatients(toArray(res?.data));
        setLoadError(false);
      } catch (err) {
        console.error("Patient search failed:", err);
        setLoadError(true);
        setPatients(allPatients);
        Swal.fire({
          icon: "error",
          title: "Search failed",
          text: getErrorMessage(err, "Could not reach the server. Showing the last loaded list."),
          confirmButtonColor: "var(--color-primary, #12715A)",
        });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, statusFilter, allPatients]);

  // Client-side re-filter of the current `patients` list — safety net for
  // the offline fallback path above, and covers the case where the search
  // API doesn't filter by every field the search box matches on.
  const filtered = useMemo(() => {
    let list = Array.isArray(patients) ? patients : [];
    if (statusFilter) {
      list = list.filter((p) => p.status === statusFilter);
    }
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      list = list.filter((p) => {
        const fullName = (p.fullName || `${p.firstName || ""} ${p.lastName || ""}`).toLowerCase();
        return (
          fullName.includes(q) ||
          (p.mobileNumber || "").includes(q) ||
          (p.mrn || p.patientCode || "").toLowerCase().includes(q) ||
          (p.city || "").toLowerCase().includes(q)
        );
      });
    }
    return list;
  }, [patients, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    const list = Array.isArray(allPatients) ? allPatients : [];
    const total = list.length;
    const active = list.filter((p) => p.status === "Active").length;
    const inactive = list.filter((p) => p.status === "Inactive").length;
    return { total, active, inactive };
  }, [allPatients]);

  const openCreate = () => {
    setModalMode("create");
    setActivePatient(null);
    setModalOpen(true);
  };

  // If this patient's photo has already been preloaded, hand it to the
  // modal so the edit form opens instantly. If not (still loading),
  // photoFilePath stays undefined and the modal fetches it itself.
  const openEdit = (patient) => {
    setModalMode("edit");
    setActivePatient({ ...patient, photoFilePath: photoCache.current[patient.patientId] });
    setModalOpen(true);
  };

  // Keeps the photo cache in sync after a save, so the avatar and the next
  // edit-open show the new photo without another request.
  const cachePhoto = (patientId, photoFilePath) => {
    if (!patientId || !photoFilePath) return;
    photoCache.current[patientId] = photoFilePath;
    setPhotos({ ...photoCache.current });
  };

  const handleSave = async (formData) => {
    setSaving(true);
    // The photo must never be merged into list state (it's a huge base64
    // string) — it lives only in photoCache, same as doctors.
    const { photoFilePath: newPhoto, ...formWithoutPhoto } = formData;
    try {
      if (modalMode === "edit" && activePatient) {
        const res = await updatePatient(activePatient.patientId, formData);
        const updated = unwrapPatient(res?.data);
        const merge = (p) =>
          p.patientId === activePatient.patientId ? { ...p, ...formWithoutPhoto, ...updated } : p;
        setAllPatients((prev) => (Array.isArray(prev) ? prev : []).map(merge));
        setPatients((prev) => (Array.isArray(prev) ? prev : []).map(merge));
        cachePhoto(activePatient.patientId, newPhoto);
        setModalOpen(false);

        const displayName =
          updated?.fullName ||
          `${updated?.firstName || formWithoutPhoto.firstName || ""} ${updated?.lastName || formWithoutPhoto.lastName || ""}`.trim();
        Swal.fire({
          icon: "success",
          title: "Patient updated",
          text: `${displayName}'s details were saved.`,
          confirmButtonColor: "var(--color-primary, #12715A)",
          timer: 2000,
          timerProgressBar: true,
        });
      } else {
        const res = await createPatient(formData);
        const created = unwrapPatient(res?.data);
        if (!created) {
          // No fabricated temp row — if the API didn't confirm the new
          // patient, treat it as a failure rather than faking a record.
          throw new Error("The server did not confirm the new patient was created.");
        }
        // Cache the photo the user just uploaded (or mark "no photo") so
        // the background loader doesn't fetch it again.
        photoCache.current[created.patientId] = newPhoto || "";
        setPhotos({ ...photoCache.current });
        setAllPatients((prev) => [created, ...(Array.isArray(prev) ? prev : [])]);
        setPatients((prev) => [created, ...(Array.isArray(prev) ? prev : [])]);
        setModalOpen(false);

        const displayName =
          created.fullName || `${created.firstName || ""} ${created.lastName || ""}`.trim();
        Swal.fire({
          icon: "success",
          title: "Patient registered",
          text: `${displayName} was added successfully.`,
          confirmButtonColor: "var(--color-primary, #12715A)",
          timer: 2000,
          timerProgressBar: true,
        });
      }
    } catch (err) {
      console.error("Save patient failed:", err);
      Swal.fire({
        icon: "error",
        title: "Couldn't save patient",
        text: getErrorMessage(err, "Could not save the patient record. Please check the form and try again."),
        confirmButtonColor: "var(--color-primary, #12715A)",
      });
    } finally {
      setSaving(false);
    }
  };

  // Delete is a self-contained SweetAlert2 flow: confirm -> delete ->
  // success toast, all triggered directly from the button click.
  const handleDeleteClick = async (patient) => {
    const displayName = patient.fullName || `${patient.firstName || ""} ${patient.lastName || ""}`.trim();
    const code = patient.mrn || patient.patientCode;

    const result = await Swal.fire({
      icon: "warning",
      title: "Delete patient record?",
      html: `This will permanently remove <strong>${displayName}</strong> (${code}) from the system. This cannot be undone.`,
      showCancelButton: true,
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "var(--color-danger, #dc2626)",
      cancelButtonColor: "var(--color-secondary, #6b7280)",
      reverseButtons: true,
      focusCancel: true,
    });

    if (!result.isConfirmed) return;

    Swal.fire({
      title: "Deleting…",
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => Swal.showLoading(),
    });

    try {
      await deletePatient(patient.patientId);
      const remove = (p) => p.patientId !== patient.patientId;
      setAllPatients((prev) => (Array.isArray(prev) ? prev : []).filter(remove));
      setPatients((prev) => (Array.isArray(prev) ? prev : []).filter(remove));
      await Swal.fire({
        icon: "success",
        title: "Deleted",
        text: `${displayName} has been removed.`,
        confirmButtonColor: "var(--color-primary, #12715A)",
        timer: 1800,
        timerProgressBar: true,
      });
    } catch (err) {
      console.error("Delete patient failed:", err);
      Swal.fire({
        icon: "error",
        title: "Couldn't delete patient",
        text: getErrorMessage(err, "Could not delete this patient record."),
        confirmButtonColor: "var(--color-primary, #12715A)",
      });
    }
  };

  return (
    <div className="app-page">
      <div className="app-header">
        <div>
          <h1>Patient records</h1>
          <p>Search, register, and manage patient demographics.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          + New patient
        </button>
      </div>

      <div className="app-stats">
        <div className="app-stat-card">
          <div className="app-stat-label">Total patients</div>
          <div className="app-stat-value">{stats.total}</div>
        </div>
        <div className="app-stat-card">
          <div className="app-stat-label">Active</div>
          <div className="app-stat-value" style={{ color: "var(--color-success)" }}>{stats.active}</div>
        </div>
        <div className="app-stat-card">
          <div className="app-stat-label">Inactive</div>
          <div className="app-stat-value" style={{ color: "var(--color-warning)" }}>{stats.inactive}</div>
        </div>
      </div>

      <div className="app-toolbar">
        <div className="app-search">
          <span className="app-search-icon">🔍</span>
          <input
            placeholder="Search by name, phone, MRN, or city…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          className="app-filter-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All status</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
          <option value="Deceased">Deceased</option>
        </select>
      </div>

      {loading ? (
        <div className="app-loading">Loading patient records…</div>
      ) : loadError && filtered.length === 0 ? (
        <div className="app-empty">
          <div className="app-empty-icon">⚠️</div>
          <h3>Couldn't load patients</h3>
          <p>There was a problem reaching the server. Try again.</p>
          <button className="btn btn-secondary" onClick={loadPatients} style={{ marginTop: 12 }}>
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="app-empty">
          <div className="app-empty-icon">🗂️</div>
          <h3>No patients found</h3>
          <p>Try a different search, or register a new patient.</p>
        </div>
      ) : (
        <>
          {/* ── Desktop table (≥860px) ── */}
          <div className="app-table-wrap">
            <table className="app-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Age / gender</th>
                  <th>Phone</th>
                  <th>City</th>
                  <th>Blood group</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.patientId}>
                    <td>
                      <div className="app-name-cell">
                        <PatientAvatar
                          photo={photos[p.patientId]}
                          firstName={p.firstName}
                          lastName={p.lastName}
                        />
                        <div>
                          <div className="app-name-main">
                            {p.fullName || `${p.firstName || ""} ${p.lastName || ""}`}
                          </div>
                          <div className="app-name-sub">{p.mrn || p.patientCode}</div>
                        </div>
                      </div>
                    </td>
                    <td>{calcAge(p.dateOfBirth)} yrs · {p.gender}</td>
                    <td>{p.mobileNumber}</td>
                    <td>{p.city}</td>
                    <td>{p.bloodGroup || "—"}</td>
                    <td>
                      <span className={`badge ${statusBadgeClass(p.status)}`}>{p.status}</span>
                    </td>
                    <td>
                      <div className="app-actions-cell">
                        <button className="btn btn-secondary btn-icon" onClick={() => openEdit(p)} aria-label="Edit">
                          ✎
                        </button>
                        <button
                          className="btn btn-secondary btn-icon"
                          onClick={() => handleDeleteClick(p)}
                          aria-label="Delete"
                          style={{ color: "var(--color-danger)" }}
                        >
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ── Mobile / tablet cards (<860px) ── */}
          <div className="app-cards">
            {filtered.map((p) => (
              <div className="app-card" key={p.patientId}>
                <div className="app-card-top">
                  <div className="app-card-info">
                    <PatientAvatar
                      photo={photos[p.patientId]}
                      firstName={p.firstName}
                      lastName={p.lastName}
                    />
                    <div>
                      <div className="app-name-main">
                        {p.fullName || `${p.firstName || ""} ${p.lastName || ""}`}
                      </div>
                      <div className="app-name-sub">{p.mrn || p.patientCode}</div>
                    </div>
                  </div>
                  <span className={`badge ${statusBadgeClass(p.status)}`}>{p.status}</span>
                </div>
                <div className="app-card-body">
                  <div>
                    <div className="app-card-field-label">Age / gender</div>
                    <div className="app-card-field-value">{calcAge(p.dateOfBirth)} yrs · {p.gender}</div>
                  </div>
                  <div>
                    <div className="app-card-field-label">Phone</div>
                    <div className="app-card-field-value">{p.mobileNumber}</div>
                  </div>
                  <div>
                    <div className="app-card-field-label">City</div>
                    <div className="app-card-field-value">{p.city}</div>
                  </div>
                  <div>
                    <div className="app-card-field-label">Blood group</div>
                    <div className="app-card-field-value">{p.bloodGroup || "—"}</div>
                  </div>
                </div>
                <div className="app-card-actions">
                  <button className="btn btn-secondary" onClick={() => openEdit(p)}>
                    Edit
                  </button>
                  <button
                    className="btn btn-secondary"
                    style={{ color: "var(--color-danger)" }}
                    onClick={() => handleDeleteClick(p)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <PatientFormModal
        open={modalOpen}
        mode={modalMode}
        initialData={activePatient}
        existingPatients={allPatients}
        saving={saving}
        onCancel={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}