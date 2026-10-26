import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Swal from "sweetalert2";

import { getVisit, saveVisitVitals } from "../../api/visitApi";
import { getErrorMessage } from "../../utils/getErrorMessage";

import "../../styles.css";
//import "./VisitReport.css";

/*
|--------------------------------------------------------------------------
| Patient Report (one visit)           route: /visits/:visitId
|--------------------------------------------------------------------------
| Phase 1: patient card, visit status, information, vital signs.
| Test reports and prescriptions are placeholders for the next phases.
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
    mrn: pick(v, "mrn", "MRN"),
    gender: pick(v, "gender", "Gender"),
    dateOfBirth: pick(v, "dateOfBirth", "DateOfBirth"),
    mobileNumber: pick(v, "mobileNumber", "MobileNumber"),
    doctorName: pick(v, "doctorName", "DoctorName"),
    doctorSpecialization: pick(v, "doctorSpecialization", "DoctorSpecialization"),
    lastVisitDate: pick(v, "lastVisitDate", "LastVisitDate"),
    heartRate: pick(v, "heartRate", "HeartRate"),
    oxygenSaturation: pick(v, "oxygenSaturation", "OxygenSaturation"),
    temperature: pick(v, "temperature", "Temperature"),
    glucoseLevel: pick(v, "glucoseLevel", "GlucoseLevel"),
    vitalsRecordedAt: pick(v, "vitalsRecordedAt", "VitalsRecordedAt"),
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
};

function statusMeta(status) {
  const key = String(status || "open").toLowerCase().replace(/[\s_-]/g, "");
  return STATUS_META[key] || { label: String(status), tone: "open" };
}

const VITAL_FIELDS = [
  { key: "heartRate", icon: "❤️", label: "Heart Rate", unit: "bpm", min: 20, max: 300, step: 1 },
  { key: "oxygenSaturation", icon: "🫁", label: "Oxygen Saturation", unit: "%", min: 50, max: 100, step: 0.1 },
  { key: "temperature", icon: "🌡️", label: "Body Temperature", unit: "°F", min: 80, max: 115, step: 0.1 },
  { key: "glucoseLevel", icon: "🩸", label: "Glucose Level", unit: "mg/dl", min: 10, max: 1000, step: 0.1 },
];

/* ---------- page ---------- */

export default function VisitReport() {
  const { visitId } = useParams();

  const [visit, setVisit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [vitalsError, setVitalsError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getVisit(visitId);
      setVisit(normalizeVisit(res.data));
    } catch (err) {
      setVisit(null);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [visitId]);

  useEffect(() => {
    load();
  }, [load]);

  const saveVitals = async (payload) => {
    setSaving(true);
    setVitalsError("");
    try {
      await saveVisitVitals(visitId, payload);
      setVitalsOpen(false);
      await load();
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Vital signs saved",
        showConfirmButton: false,
        timer: 2200,
        timerProgressBar: true,
      });
    } catch (err) {
      setVitalsError(getErrorMessage(err)); // shown inside the popup
    } finally {
      setSaving(false);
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
  const hasVitals = VITAL_FIELDS.some((f) => visit[f.key] !== "");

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
                  <div className="vr-meta">Patient ID: {visit.mrn || "—"}</div>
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
                      disabled={status.tone === "closed"}
                    >
                      {hasVitals ? "Update vitals" : "Record vitals"}
                    </button>
                  </div>

                  <div className="vr-vitals">
                    {VITAL_FIELDS.map((f) => (
                      <div className="vr-tile" key={f.key}>
                        <div className="vr-tile-icon">{f.icon}</div>
                        <div className="vr-tile-label">{f.label}</div>
                        <div className="vr-tile-value">
                          {visit[f.key] === "" ? "—" : Number(visit[f.key])}
                          {visit[f.key] !== "" && <span className="vr-tile-unit"> {f.unit}</span>}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="vr-note">
                    {visit.vitalsRecordedAt
                      ? `Last recorded ${formatDateTime(visit.vitalsRecordedAt)}`
                      : "No vital signs recorded for this visit yet."}
                  </div>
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
          visit={visit}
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

function VitalsModal({ visit, saving, error, onClose, onSubmit }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(VITAL_FIELDS.map((f) => [f.key, visit[f.key] === "" ? "" : String(Number(visit[f.key]))]))
  );
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  const submit = (e) => {
    e.preventDefault();
    if (saving) return;

    const payload = {};
    for (const f of VITAL_FIELDS) {
      const raw = String(values[f.key]).trim();
      if (raw === "") {
        payload[f.key] = null;
        continue;
      }
      const n = Number(raw);
      if (Number.isNaN(n) || n < f.min || n > f.max) {
        setLocalError(`${f.label} must be between ${f.min} and ${f.max} ${f.unit}.`);
        return;
      }
      payload[f.key] = n;
    }

    if (Object.values(payload).every((v) => v === null)) {
      setLocalError("Enter at least one vital sign.");
      return;
    }

    setLocalError("");
    onSubmit(payload);
  };

  return (
    <div className="app-modal-overlay" onClick={() => !saving && onClose()}>
      <div
        className="app-modal"
        style={{ width: "min(560px, 94vw)", maxWidth: "94vw" }}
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
            <div className="app-form-grid" style={{ rowGap: 14 }}>
              {VITAL_FIELDS.map((f, i) => (
                <div className="field" key={f.key}>
                  <label htmlFor={`vital-${f.key}`}>
                    {f.label} ({f.unit})
                  </label>
                  <input
                    id={`vital-${f.key}`}
                    type="number"
                    inputMode="decimal"
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    autoFocus={i === 0}
                    value={values[f.key]}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  />
                </div>
              ))}
            </div>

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
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Save vitals"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}