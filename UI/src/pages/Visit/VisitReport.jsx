import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Swal from "sweetalert2";

import { getVisit } from "../../api/visitApi";
import {
 
  getVisitVitals,
  saveVisitVitalList,
  deleteVisitVital,
} from "../../api/visitApi";
import {getVitalMaster} from "../../api/vitalApi";
import { getErrorMessage } from "../../utils/getErrorMessage";

import "../../styles.css";
//import "./VisitReport.css";

/*
|--------------------------------------------------------------------------
| Patient Report (one visit)           route: /visit-report   (visitId arrives in router state)
|--------------------------------------------------------------------------
| Vital signs come from the master list (tbl_VitalMaster): the popup lists every
| active vital sign with a checkbox, and an input appears for each one that is ticked.
|--------------------------------------------------------------------------
*/

/* ---------- helpers ---------- */

// first key that has a value (the API may send camelCase or PascalCase)
const pick = (o, ...keys) => {
  for (const k of keys) {
    if (o?.[k] !== undefined && o?.[k] !== null) return o[k];
  }
  return "";
};

const toArray = (data) => (Array.isArray(data) ? data : data?.items || []);
const toNumberOrNull = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

function normalizeVisit(v) {
  return {
    visitId: pick(v, "visitId", "VisitId"),
    visitNumber: pick(v, "visitNumber", "VisitNumber"),
    appointmentId: pick(v, "appointmentId", "AppointmentId"),
    status: pick(v, "status", "Status") || "Open",
    visitDate: pick(v, "visitDate", "VisitDate"),
    reason: pick(v, "reason", "Reason"),
    firstName: pick(v, "firstName", "FirstName"),
    lastName: pick(v, "lastName", "LastName"),
    patientCode: pick(v, "patientCode", "PatientCode", "mrn", "MRN"),   // the API sends the MRN as patientCode
    gender: pick(v, "gender", "Gender"),
    dateOfBirth: pick(v, "dateOfBirth", "DateOfBirth"),
    mobileNumber: pick(v, "mobileNumber", "MobileNumber"),
    doctorName: pick(v, "doctorName", "DoctorName"),
    doctorSpecialization: pick(v, "doctorSpecialization", "DoctorSpecialization"),
    lastVisitDate: pick(v, "lastVisitDate", "LastVisitDate"),
  };
}

function normalizeMaster(m) {
  return {
    id: pick(m, "vitalMasterId", "VitalMasterId"),
    code: pick(m, "vitalCode", "VitalCode"),
    name: pick(m, "vitalName", "VitalName"),
    unit: pick(m, "unit", "Unit"),
    min: toNumberOrNull(pick(m, "minValue", "MinValue")),
    max: toNumberOrNull(pick(m, "maxValue", "MaxValue")),
    decimals: Number(pick(m, "decimalPlaces", "DecimalPlaces")) || 0,
    sortOrder: Number(pick(m, "sortOrder", "SortOrder")) || 0,
  };
}

function normalizeVital(v) {
  return {
    id: pick(v, "vitalMasterId", "VitalMasterId"),
    code: pick(v, "vitalCode", "VitalCode"),
    name: pick(v, "vitalName", "VitalName"),
    unit: pick(v, "unit", "Unit"),
    decimals: Number(pick(v, "decimalPlaces", "DecimalPlaces")) || 0,
    sortOrder: Number(pick(v, "sortOrder", "SortOrder")) || 0,
    value: Number(pick(v, "vitalValue", "VitalValue")),
    recordedAt: pick(v, "recordedAt", "RecordedAt"),
  };
}

function ageFromDob(dob) {
  if (!dob) return "";
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 0 ? String(age) : "";
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const STATUS_META = {
  open: { label: "Open", tone: "open" },
  inprogress: { label: "In progress", tone: "progress" },
  closed: { label: "Closed", tone: "closed" },
  completed: { label: "Completed", tone: "closed" },
};

function statusMeta(status) {
  const key = String(status || "open").toLowerCase().replace(/[\s_-]/g, "");
  return STATUS_META[key] || { label: String(status), tone: "open" };
}

const VITAL_ICONS = {
  TEMP: "🌡️",
  PULSE: "❤️",
  BP_SYS: "🩺",
  BP_DIA: "🩺",
  RESP: "🌬️",
  SPO2: "🫁",
  HEIGHT: "📏",
  WEIGHT: "⚖️",
  BMI: "📊",
  PAIN: "😣",
};

const formatVitalValue = (v) => v.value.toFixed(v.decimals);

// input step from the number of decimals: 0 -> 1, 1 -> 0.1, 2 -> 0.01
const stepFor = (decimals) => (decimals > 0 ? `0.${"0".repeat(decimals - 1)}1` : "1");

const toast = (title) =>
  Swal.fire({
    toast: true,
    position: "top-end",
    icon: "success",
    title,
    showConfirmButton: false,
    timer: 2200,
    timerProgressBar: true,
  });

/* ---------- page ---------- */

export default function VisitReport() {
  // the visit id is passed with navigate("/visit-report", { state: { visitId } }), not in the URL.
  // It is also kept in sessionStorage so a browser refresh still opens the same visit.
  const { state } = useLocation();
  const visitId = state?.visitId ?? sessionStorage.getItem("currentVisitId");

  useEffect(() => {
    if (state?.visitId) sessionStorage.setItem("currentVisitId", String(state.visitId));
  }, [state]);

  const [visit, setVisit] = useState(null);
  const [vitals, setVitals] = useState([]); // recorded for this visit
  const [master, setMaster] = useState([]); // every active vital sign (for the popup list)
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [vitalsLoadError, setVitalsLoadError] = useState("");

  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [vitalsError, setVitalsError] = useState("");

  const load = useCallback(async () => {
    if (!visitId) {
      setVisit(null);
      setError("No visit selected. Open a visit from the Appointments page.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const [visitRes, vitalsRes, masterRes] = await Promise.allSettled([
      getVisit(visitId),
      getVisitVitals(visitId),
      getVitalMaster(true),
    ]);

    if (visitRes.status !== "fulfilled") {
      setVisit(null);
      setError(getErrorMessage(visitRes.reason));
      setLoading(false);
      return;
    }

    setVisit(normalizeVisit(visitRes.value.data));

    setVitals(
      vitalsRes.status === "fulfilled"
        ? toArray(vitalsRes.value.data)
            .map(normalizeVital)
            .sort((a, b) => a.sortOrder - b.sortOrder)
        : []
    );

    setMaster(
      masterRes.status === "fulfilled"
        ? toArray(masterRes.value.data)
            .map(normalizeMaster)
            .sort((a, b) => a.sortOrder - b.sortOrder)
        : []
    );

    const failed = [vitalsRes, masterRes].find((r) => r.status === "rejected");
    setVitalsLoadError(failed ? getErrorMessage(failed.reason) : "");

    setLoading(false);
  }, [visitId]);

  useEffect(() => {
    load();
  }, [load]);

  const saveVitals = async (entries) => {
    setSaving(true);
    setVitalsError("");
    try {
      await saveVisitVitalList(visitId, entries);
      setVitalsOpen(false);
      await load();
      toast("Vital signs saved");
    } catch (err) {
      setVitalsError(getErrorMessage(err)); // shown inside the popup
    } finally {
      setSaving(false);
    }
  };

  const removeVital = async (v) => {
    const result = await Swal.fire({
      icon: "warning",
      title: `Remove ${v.name}?`,
      text: "This deletes the recorded value for this visit.",
      showCancelButton: true,
      confirmButtonText: "Yes, remove",
      confirmButtonColor: "#dc2626",
    });
    if (!result.isConfirmed) return;

    try {
      await deleteVisitVital(visitId, v.id);
      await load();
      toast("Vital sign removed");
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Couldn't remove vital sign",
        text: getErrorMessage(err),
        confirmButtonColor: "var(--color-primary)",
      });
    }
  };

  /* ----- states ----- */

  if (loading && !visit) {
    return (
      <div className="app-empty">
        <p>Loading patient report…</p>
      </div>
    );
  }

  if (!visit) {
    return (
      <div className="app-empty">
        <h2>Visit not found</h2>
        <p>{error || "This visit does not exist."}</p>
        <Link to="/appointments" className="btn btn-primary">
          Back to Appointments
        </Link>
      </div>
    );
  }

  const name = `${visit.firstName} ${visit.lastName}`.trim() || "Patient";
  const initials = `${visit.firstName?.[0] || ""}${visit.lastName?.[0] || ""}`.toUpperCase() || "P";
  const age = ageFromDob(visit.dateOfBirth);
  const status = statusMeta(visit.status);
  const closed = status.tone === "closed";
  const lastRecordedAt = vitals
    .map((v) => v.recordedAt)
    .filter(Boolean)
    .sort()
    .pop();

  /* ----- render ----- */

  return (
    <div className="hh-shell">
      <div className="hh-shell-main">
        <div className="hh-shell-body">
          <div className="hh-schedule-content">
            <Link to="/appointments" className="hh-back-link vr-noprint">
              ← Back to Appointments
            </Link>

            <div className="app-header" style={{ marginTop: 6 }}>
              <div>
                <h1>Patient Report</h1>
                <p>
                  {visit.visitNumber ? `Visit ${visit.visitNumber} · ` : ""}
                  {formatDateTime(visit.visitDate)}
                  {visit.doctorName ? ` · Dr. ${visit.doctorName}` : ""}
                </p>
              </div>
            </div>

            <div className="vr-grid">
              {/* ===== LEFT COLUMN ===== */}
              <aside className="vr-side">
                <section className="vr-card vr-patient">
                  <span className="vr-avatar">{initials}</span>
                  <h2 className="vr-name">{name}</h2>
                  <div className="vr-meta">Patient Code: {visit.patientCode || "—"}</div>
                  <div className="vr-meta">{age ? `Age: ${age}` : "Age: —"}</div>
                </section>

                <section className="vr-card vr-status-card">
                  <div className="vr-label">Status</div>
                  <div className={`vr-status vr-status-${status.tone}`}>{status.label}</div>
                </section>

                <section className="vr-card">
                  <h3 className="vr-card-title">Information</h3>
                  <dl className="vr-info">
                    <dt>Gender</dt>
                    <dd>{visit.gender || "—"}</dd>
                    <dt>Date of birth</dt>
                    <dd>{formatDate(visit.dateOfBirth)}</dd>
                    <dt>Phone</dt>
                    <dd>{visit.mobileNumber || "—"}</dd>
                    <dt>Doctor</dt>
                    <dd>
                      {visit.doctorName ? `Dr. ${visit.doctorName}` : "—"}
                      {visit.doctorSpecialization ? ` (${visit.doctorSpecialization})` : ""}
                    </dd>
                    <dt>Reason</dt>
                    <dd>{visit.reason || "—"}</dd>
                    <dt>Last visit</dt>
                    <dd>{formatDate(visit.lastVisitDate)}</dd>
                  </dl>
                </section>
              </aside>

              {/* ===== RIGHT COLUMN ===== */}
              <main className="vr-main">
                <div className="vr-actions vr-noprint">
                  <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                    🖨️ Print Patient Report
                  </button>
                  <button type="button" className="btn btn-primary" disabled title="Coming soon">
                    ✉️ Email Report
                  </button>
                  <button type="button" className="btn btn-primary" disabled title="Coming soon">
                    Post-Op Notes
                  </button>
                </div>

                <section className="vr-card">
                  <div className="vr-card-head">
                    <h3 className="vr-card-title">Vital Signs</h3>
                    <button
                      type="button"
                      className="btn btn-secondary vr-noprint"
                      onClick={() => {
                        setVitalsError("");
                        setVitalsOpen(true);
                      }}
                      disabled={closed}
                    >
                      {vitals.length ? "Update vitals" : "Record vitals"}
                    </button>
                  </div>

                  {vitalsLoadError && (
                    <div className="error-text" style={{ marginBottom: 10 }}>
                      Couldn't load vital signs: {vitalsLoadError}
                    </div>
                  )}

                  {vitals.length === 0 ? (
                    <div className="vr-placeholder">No vital signs recorded for this visit yet.</div>
                  ) : (
                    <div className="vr-vitals">
                      {vitals.map((v) => (
                        <div className="vr-tile" key={v.id}>
                          {!closed && (
                            <button
                              type="button"
                              className="vr-tile-remove vr-noprint"
                              title={`Remove ${v.name}`}
                              aria-label={`Remove ${v.name}`}
                              onClick={() => removeVital(v)}
                            >
                              ✕
                            </button>
                          )}
                          <div className="vr-tile-icon">{VITAL_ICONS[v.code] || "➕"}</div>
                          <div className="vr-tile-label">{v.name}</div>
                          <div className="vr-tile-value">
                            {formatVitalValue(v)}
                            <span className="vr-tile-unit"> {v.unit}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {lastRecordedAt && <div className="vr-note">Last recorded {formatDateTime(lastRecordedAt)}</div>}
                </section>

                <section className="vr-card">
                  <h3 className="vr-card-title">Test Reports</h3>
                  <div className="vr-placeholder">Test reports will be added in the next phase.</div>
                </section>

                <section className="vr-card">
                  <h3 className="vr-card-title">Prescriptions</h3>
                  <div className="vr-placeholder">Prescriptions will be added in the next phase.</div>
                </section>
              </main>
            </div>
          </div>
        </div>
      </div>

      {vitalsOpen && (
        <VitalsModal
          master={master}
          current={vitals}
          saving={saving}
          error={vitalsError}
          onClose={() => setVitalsOpen(false)}
          onSubmit={saveVitals}
        />
      )}
    </div>
  );
}

/* ---------- record vitals popup ---------- */
/* 1. tick the vital signs to record   2. an input appears for every ticked one   3. save */

function VitalsModal({ master, current, saving, error, onClose, onSubmit }) {
  const [selected, setSelected] = useState(() => new Set(current.map((v) => v.id)));
  const [values, setValues] = useState(() =>
    Object.fromEntries(current.map((v) => [v.id, v.value.toFixed(v.decimals)]))
  );
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const chosen = master.filter((m) => selected.has(m.id));

  const submit = (e) => {
    e.preventDefault();
    if (saving) return;

    const raw = {};
    chosen.forEach((m) => {
      raw[m.id] = String(values[m.id] ?? "").trim();
    });

    // BMI is worked out from height and weight when it is ticked but left empty
    const byCode = Object.fromEntries(master.map((m) => [m.code, m]));
    const { BMI: bmi, HEIGHT: height, WEIGHT: weight } = byCode;
    if (bmi && selected.has(bmi.id) && raw[bmi.id] === "" && height && weight && raw[height.id] && raw[weight.id]) {
      const meters = Number(raw[height.id]) / 100;
      const kg = Number(raw[weight.id]);
      if (meters > 0 && kg > 0) raw[bmi.id] = (kg / (meters * meters)).toFixed(1);
    }

    const entries = [];
    for (const m of chosen) {
      const text = raw[m.id];
      if (text === "") continue; // ticked but empty: skipped

      const n = Number(text);
      if (Number.isNaN(n) || (m.min !== null && n < m.min) || (m.max !== null && n > m.max)) {
        setLocalError(`${m.name} must be between ${m.min ?? "…"} and ${m.max ?? "…"} ${m.unit}.`);
        return;
      }
      entries.push({ vitalMasterId: m.id, value: n });
    }

    if (entries.length === 0) {
      setLocalError("Tick a vital sign and enter its value.");
      return;
    }

    setLocalError("");
    onSubmit(entries);
  };

  return (
    <div className="app-modal-overlay" onClick={() => !saving && onClose()}>
      <div
        className="app-modal"
        style={{ width: "min(640px, 94vw)", maxWidth: "94vw" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vitals-title"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={submit}>
          <div className="app-modal-header">
            <h2 id="vitals-title">Record Vital Signs</h2>
            <button type="button" className="btn-icon" onClick={onClose} disabled={saving} aria-label="Close">
              ✕
            </button>
          </div>

          <div className="app-modal-body">
            {master.length === 0 ? (
              <div className="vr-placeholder">
                No vital signs are set up yet. Run the vitals SQL script to add the master list.
              </div>
            ) : (
              <>
                <div className="vr-check-title">Select the vital signs to record</div>
                <div className="vr-check-grid">
                  {master.map((m) => (
                    <label className={`vr-check ${selected.has(m.id) ? "on" : ""}`} key={m.id}>
                      <input
                        type="checkbox"
                        checked={selected.has(m.id)}
                        onChange={() => toggle(m.id)}
                        disabled={saving}
                      />
                      <span>
                        {m.name} <span className="vr-check-unit">({m.unit})</span>
                      </span>
                    </label>
                  ))}
                </div>

                {chosen.length > 0 && (
                  <div className="app-form-grid vr-inputs">
                    {chosen.map((m) => (
                      <div className="field" key={m.id}>
                        <label htmlFor={`vital-${m.id}`}>
                          {m.name} ({m.unit})
                        </label>
                        <input
                          id={`vital-${m.id}`}
                          type="number"
                          inputMode="decimal"
                          min={m.min ?? undefined}
                          max={m.max ?? undefined}
                          step={stepFor(m.decimals)}
                          value={values[m.id] ?? ""}
                          placeholder={m.code === "BMI" ? "Auto from height & weight" : ""}
                          onChange={(e) => setValues((v) => ({ ...v, [m.id]: e.target.value }))}
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="vr-note">
                  Vital signs you leave unticked stay unchanged. Use ✕ on a tile to remove a recorded one.
                </div>
              </>
            )}

            {(localError || error) && (
              <div className="error-text" style={{ marginTop: 12 }}>
                {localError || error}
              </div>
            )}
          </div>

          <div className="app-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || master.length === 0}>
              {saving ? "Saving…" : "Save vitals"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}