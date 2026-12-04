import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link, useLocation } from "react-router-dom";
import Swal from "sweetalert2";

import {
  getVisit,
  getVisitVitals,
  saveVisitVitalList,
} from "../../api/visitApi";
import { getVitalMaster } from "../../api/vitalApi";
import { getErrorMessage } from "../../utils/getErrorMessage";

import "../../styles.css";

/* ---------------- Helpers ---------------- */

const pick = (o, ...keys) => {
  for (const k of keys) {
    if (o?.[k] !== undefined && o?.[k] !== null) return o[k];
  }
  return "";
};

const toArray = (data) => (Array.isArray(data) ? data : data?.items || []);
const toNumberOrNull = (v) =>
  v === "" || v === null || v === undefined ? null : Number(v);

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
    patientCode: pick(v, "patientCode", "PatientCode", "mrn", "MRN"),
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
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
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

const formatVitalValue = (v) => v.value.toFixed(v.decimals);
const stepFor = (decimals) =>
  decimals > 0 ? `0.${"0".repeat(decimals - 1)}1` : "1";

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

/* ---------------- Static medicine list (replace with API later) ---------------- */

const MEDICINE_OPTIONS = [
  { id: 1, name: "Paracetamol 500 mg Tablet" },
  { id: 2, name: "Paracetamol 650 mg Tablet (Dolo 650)" },
  { id: 3, name: "Paracetamol 250 mg/5 ml Syrup" },
  { id: 4, name: "Ibuprofen 400 mg Tablet" },
  { id: 5, name: "Diclofenac 50 mg Tablet" },
  { id: 6, name: "Aspirin 75 mg Tablet" },
  { id: 7, name: "Amoxicillin 500 mg Capsule" },
  { id: 8, name: "Amoxicillin 250 mg/5 ml Syrup" },
  { id: 9, name: "Amoxicillin + Clavulanic Acid 625 mg Tablet (Augmentin 625)" },
  { id: 10, name: "Azithromycin 500 mg Tablet" },
  { id: 11, name: "Ciprofloxacin 500 mg Tablet" },
  { id: 12, name: "Cefixime 200 mg Tablet" },
  { id: 13, name: "Ceftriaxone 1 g Injection" },
  { id: 14, name: "Metronidazole 400 mg Tablet" },
  { id: 15, name: "Doxycycline 100 mg Capsule" },
  { id: 16, name: "Cetirizine 10 mg Tablet" },
  { id: 17, name: "Levocetirizine 5 mg Tablet" },
  { id: 18, name: "Montelukast 10 mg Tablet" },
  { id: 19, name: "Salbutamol 100 mcg Inhaler" },
  { id: 20, name: "Dextromethorphan Cough Syrup" },
  { id: 21, name: "Pantoprazole 40 mg Tablet" },
  { id: 22, name: "Omeprazole 20 mg Capsule" },
  { id: 23, name: "Ranitidine 150 mg Tablet" },
  { id: 24, name: "Domperidone 10 mg Tablet" },
  { id: 25, name: "Ondansetron 4 mg Tablet" },
  { id: 26, name: "ORS Sachet" },
  { id: 27, name: "Metformin 500 mg Tablet" },
  { id: 28, name: "Glimepiride 2 mg Tablet" },
  { id: 29, name: "Amlodipine 5 mg Tablet" },
  { id: 30, name: "Atenolol 50 mg Tablet" },
  { id: 31, name: "Telmisartan 40 mg Tablet" },
  { id: 32, name: "Atorvastatin 10 mg Tablet" },
  { id: 33, name: "Vitamin D3 60000 IU Sachet" },
  { id: 34, name: "Vitamin B Complex Tablet" },
  { id: 35, name: "Iron + Folic Acid Tablet" },
  { id: 36, name: "Calcium + Vitamin D3 Tablet" },
  { id: 37, name: "Betadine Ointment" },
  { id: 38, name: "Clotrimazole 1% Cream" },
  { id: 39, name: "Ciprofloxacin Eye Drops" },
  { id: 40, name: "Ofloxacin Ear Drops" },
];

const DOSAGE_OPTIONS = [
  "1/2 tablet",
  "1 tablet",
  "2 tablets",
  "1 capsule",
  "2 capsules",
  "2.5 ml",
  "5 ml",
  "10 ml",
  "15 ml",
  "1 teaspoon",
  "1 puff",
  "2 puffs",
  "1 drop",
  "2 drops",
  "1 sachet",
  "1 injection",
  "1 application",
];

const ROUTE_OPTIONS = [
  "Oral",
  "Topical",
  "Inhalation",
  "Sublingual",
  "Intramuscular (IM)",
  "Intravenous (IV)",
  "Subcutaneous",
  "Eye",
  "Ear",
  "Nasal",
];

const FREQUENCY_OPTIONS = [
  "Once daily",
  "Twice daily",
  "Three times daily",
  "Four times daily",
  "Every 6 hours",
  "Every 8 hours",
  "At bedtime",
  "As needed",
];

const FOOD_OPTIONS = [
  "Before food",
  "After food",
  "With food",
  "Empty stomach",
  "Any time",
];

const MEDICINE_DURATION_OPTIONS = [
  "1 day",
  "2 days",
  "3 days",
  "4 days",
  "5 days",
  "7 days",
  "10 days",
  "14 days",
  "21 days",
  "1 month",
  "3 months",
  "Ongoing",
];

const REVISIT_TYPES = [
  "Review required",
  "Routine check-up",
  "Lab report review",
  "Medication review",
  "Procedure follow-up",
  "Referral follow-up",
];

const EMPTY_MEDICINE = {
  medicineId: "",
  name: "",
  dosage: "",
  route: "Oral",
  frequency: "",
  food: "",
  duration: "",
  quantity: "",
  instructions: "",
};

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// "1 tablet, twice daily, after food, for 3 days"
function medicineLine(m) {
  const parts = [
    m.dosage,
    m.frequency && m.frequency.toLowerCase(),
    m.food && m.food.toLowerCase(),
    m.duration && (m.duration === "Ongoing" ? "ongoing" : `for ${m.duration}`),
  ].filter(Boolean);
  const route = m.route && m.route !== "Oral" ? ` (${m.route})` : "";
  return parts.join(", ") + route;
}

/* ---------------- Page ---------------- */

export default function VisitReport() {
  const { state } = useLocation();
  const visitId = state?.visitId ?? sessionStorage.getItem("currentVisitId");

  useEffect(() => {
    if (state?.visitId) {
      sessionStorage.setItem("currentVisitId", String(state.visitId));
    }
  }, [state]);

  const [visit, setVisit] = useState(null);
  const [vitals, setVitals] = useState([]);
  const [master, setMaster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [vitalsLoadError, setVitalsLoadError] = useState("");

  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [vitalsError, setVitalsError] = useState("");

  const [chiefComplaints, setChiefComplaints] = useState({
    problem: "",
    durationValue: "",
    durationUnit: "days",
    medicalHistory: "",
    diagnosis: "",
    doctorNotes: "",
  });

  const [openSections, setOpenSections] = useState({
    complaints: true,
    diagnosis: false,
    notes: false,
    examination: false,
    medicines: false,
    investigations: false,
    followup: false,
  });

  const [revisitDate, setRevisitDate] = useState("");
  const [revisitType, setRevisitType] = useState("Review required");
  const [revisitNotes, setRevisitNotes] = useState("");

  const [medicines, setMedicines] = useState([]);
  const [medicineModal, setMedicineModal] = useState(null); // null | { item }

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
      setVitalsError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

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
  const initials =
    `${visit.firstName?.[0] || ""}${visit.lastName?.[0] || ""}`.toUpperCase() ||
    "P";
  const age = ageFromDob(visit.dateOfBirth);
  const status = statusMeta(visit.status);
  const closed = status.tone === "closed";

  const lastRecordedAt = vitals
    .map((v) => v.recordedAt)
    .filter(Boolean)
    .sort()
    .pop();

  const toggleSection = (section) => {
    setOpenSections((current) => ({
      ...current,
      [section]: !current[section],
    }));
  };

  const setField = (field) => (value) =>
    setChiefComplaints((v) => ({ ...v, [field]: value }));

  // Duration: number with up/down arrows plus a unit.
  const stepDuration = (delta) =>
    setChiefComplaints((v) => {
      const next = Math.max(1, (Number(v.durationValue) || 0) + delta);
      return { ...v, durationValue: String(next) };
    });

  const durationText = chiefComplaints.durationValue
    ? `${chiefComplaints.durationValue} ${
        Number(chiefComplaints.durationValue) === 1
          ? chiefComplaints.durationUnit.replace(/s$/, "")
          : chiefComplaints.durationUnit
      }`
    : "";

  const saveMedicine = (entry) => {
    setMedicines((list) =>
      list.some((m) => m.id === entry.id)
        ? list.map((m) => (m.id === entry.id ? entry : m))
        : [...list, entry]
    );
    setMedicineModal(null);
    toast("Medicine saved");
  };

  const removeMedicine = async (m) => {
    const result = await Swal.fire({
      icon: "warning",
      title: `Remove ${m.name}?`,
      text: "This removes the medicine from the prescription.",
      showCancelButton: true,
      confirmButtonText: "Yes, remove",
      confirmButtonColor: "#dc2626",
    });
    if (!result.isConfirmed) return;
    setMedicines((list) => list.filter((x) => x.id !== m.id));
    toast("Medicine removed");
  };

  return (
    <div className="hh-shell vr-page">
      <div className="hh-shell-main">
        <div className="hh-shell-body">
          <div className="hh-schedule-content">
            <Link to="/appointments" className="hh-back-link vr-noprint">
              ← Back to Appointments
            </Link>

            <div className="consult-header">
              <div>
                <h1>Patient Consultation</h1>
                <p>
                  Visit {visit.visitNumber || "—"} ·{" "}
                  {formatDateTime(visit.visitDate)}
                  {visit.doctorName ? ` · Dr. ${visit.doctorName}` : ""}
                </p>
              </div>
              <span className={`consult-status consult-status-${status.tone}`}>
                <span />
                {status.label}
              </span>
            </div>

            <section className="consult-patient-strip">
              <div className="consult-patient-main">
                <span className="consult-avatar">{initials}</span>
                <div>
                  <strong>{name}</strong>
                  <span>
                    {visit.patientCode || "Patient ID —"} · {age || "—"} yrs ·{" "}
                    {visit.gender || "—"}
                  </span>
                </div>
              </div>

              <div className="consult-patient-meta">
                <div>
                  <span>Visit ID</span>
                  <strong>{visit.visitNumber || visit.visitId || "—"}</strong>
                </div>
                <div>
                  <span>Doctor</span>
                  <strong>
                    {visit.doctorName ? `Dr. ${visit.doctorName}` : "—"}
                  </strong>
                </div>
                <div>
                  <span>Date</span>
                  <strong>{formatDate(visit.visitDate)}</strong>
                </div>
              </div>
            </section>

            <div className="consult-stepper" aria-label="Consultation progress">
              {[
                ["Patient Visit", true],
                ["Chief Complaints", true],
                ["Examination", vitals.length > 0],
                ["Diagnosis", Boolean(chiefComplaints.diagnosis)],
                ["Prescription", medicines.length > 0],
                ["Investigations", false],
                ["Follow-up", Boolean(revisitDate)],
                ["Complete", closed],
              ].map(([label, complete], index) => (
                <div
                  className={`consult-step ${complete ? "is-complete" : ""} ${
                    index === 1 ? "is-current" : ""
                  }`}
                  key={label}
                >
                  <span className="consult-step-dot">
                    {complete ? "✓" : index + 1}
                  </span>
                  <span>{label}</span>
                </div>
              ))}
            </div>

            <div className="consult-workspace">
              <main className="consult-form-column">
                {/* Chief complaints: one field per line */}
                <section className="consult-panel">
                  <button
                    type="button"
                    className="consult-panel-heading"
                    onClick={() => toggleSection("complaints")}
                    aria-expanded={openSections.complaints}
                  >
                    <span className="consult-panel-icon">☷</span>
                    <span className="consult-panel-title">
                      <strong>Chief Complaints</strong>
                      <small>Patient's symptoms and reason for visit</small>
                    </span>
                    <span className="consult-chevron" aria-hidden="true">
                      <Chevron open={openSections.complaints} />
                    </span>
                  </button>

                  {openSections.complaints && (
                    <div className="consult-panel-body">
                      <div className="consult-complaint-stack">
                        <div className="field">
                          <label htmlFor="consult-problem">
                            What problem is the patient experiencing?
                          </label>
                          <AutoTextarea
                            id="consult-problem"
                            placeholder="E.g. fever, headache and body pain"
                            value={chiefComplaints.problem}
                            onChange={(e) => setField("problem")(e.target.value)}
                          />
                        </div>

                        <div className="field">
                          <label htmlFor="consult-duration">Duration</label>
                          <div className="consult-duration-row">
                            <div className="consult-spin">
                              <svg
                                className="consult-spin-icon"
                                viewBox="0 0 24 24"
                                width="16"
                                height="16"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <rect x="3" y="5" width="18" height="16" rx="2" />
                                <path d="M3 10h18M8 3v4M16 3v4" />
                              </svg>
                              <input
                                id="consult-duration"
                                type="number"
                                min="1"
                                inputMode="numeric"
                                placeholder="E.g. 2"
                                value={chiefComplaints.durationValue}
                                onChange={(e) =>
                                  setField("durationValue")(e.target.value)
                                }
                              />
                              <span className="consult-spin-buttons">
                                <button
                                  type="button"
                                  aria-label="Increase duration"
                                  onClick={() => stepDuration(1)}
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  aria-label="Decrease duration"
                                  onClick={() => stepDuration(-1)}
                                >
                                  ▼
                                </button>
                              </span>
                            </div>

                            <select
                              aria-label="Duration unit"
                              value={chiefComplaints.durationUnit}
                              onChange={(e) =>
                                setField("durationUnit")(e.target.value)
                              }
                            >
                              <option value="days">Days</option>
                              <option value="weeks">Weeks</option>
                              <option value="months">Months</option>
                              <option value="years">Years</option>
                            </select>
                          </div>
                        </div>

                        <div className="field">
                          <label htmlFor="consult-history">Medical History</label>
                          <AutoTextarea
                            id="consult-history"
                            placeholder="Previous conditions / history"
                            value={chiefComplaints.medicalHistory}
                            onChange={(e) =>
                              setField("medicalHistory")(e.target.value)
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </section>

                {/* Diagnosis */}
                <TextPanel
                  id="consult-diagnosis"
                  icon="⚕"
                  title="Diagnosis"
                  subtitle="Diagnosis / suspected condition"
                  placeholder="Enter diagnosis..."
                  value={chiefComplaints.diagnosis}
                  onChange={setField("diagnosis")}
                  open={openSections.diagnosis}
                  onToggle={() => toggleSection("diagnosis")}
                />

                {/* Doctor's notes */}
                <TextPanel
                  id="consult-doctor-notes"
                  icon="▤"
                  title="Doctor's Notes"
                  subtitle="Clinical observations and advice"
                  placeholder="Enter doctor's notes..."
                  value={chiefComplaints.doctorNotes}
                  onChange={setField("doctorNotes")}
                  open={openSections.notes}
                  onToggle={() => toggleSection("notes")}
                />

                {/* Clinical examination */}
                <section className="consult-panel">
                  <button
                    type="button"
                    className="consult-panel-heading"
                    onClick={() => toggleSection("examination")}
                    aria-expanded={openSections.examination}
                  >
                    <span className="consult-panel-icon">♥</span>
                    <span className="consult-panel-title">
                      <strong>Clinical Examination</strong>
                      <small>Enter vital signs and measurements</small>
                    </span>
                    <span className="consult-chevron" aria-hidden="true">
                      <Chevron open={openSections.examination} />
                    </span>
                  </button>

                  {openSections.examination && (
                    <div className="consult-panel-body">
                      <div className="consult-inline-actions">
                        <span>
                          {vitals.length
                            ? `${vitals.length} vital signs recorded`
                            : "No examination values recorded yet"}
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={closed}
                          onClick={() => {
                            setVitalsError("");
                            setVitalsOpen(true);
                          }}
                        >
                          {vitals.length ? "Update vitals" : "Add vital signs"}
                        </button>
                      </div>

                      {vitalsLoadError && (
                        <div className="error-text">{vitalsLoadError}</div>
                      )}

                      {vitals.length > 0 && (
                        <div className="consult-vital-grid">
                          {vitals.map((v) => (
                            <div className="consult-vital-tile" key={v.id}>
                              <VitalIcon code={v.code} name={v.name} />
                              <div className="consult-vital-text">
                                <span>{v.name}</span>
                                <strong>
                                  {formatVitalValue(v)}{" "}
                                  <small>{v.unit}</small>
                                </strong>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {lastRecordedAt && (
                        <div className="consult-recorded-at">
                          Last recorded: {formatDateTime(lastRecordedAt)}
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* Prescribed medicines */}
                <section className="consult-panel">
                  <button
                    type="button"
                    className="consult-panel-heading"
                    onClick={() => toggleSection("medicines")}
                    aria-expanded={openSections.medicines}
                  >
                    <span className="consult-panel-icon">✎</span>
                    <span className="consult-panel-title">
                      <strong>Prescribed Medicines</strong>
                      <small>
                        Medicine name, dosage, frequency, food timing, duration
                        and quantity
                      </small>
                    </span>
                    <span className="consult-chevron" aria-hidden="true">
                      <Chevron open={openSections.medicines} />
                    </span>
                  </button>

                  {openSections.medicines && (
                    <div className="consult-panel-body">
                      <div className="consult-inline-actions">
                        <span>
                          {medicines.length
                            ? `${medicines.length} ${
                                medicines.length === 1 ? "medicine" : "medicines"
                              } added`
                            : "No medicines added yet"}
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={closed}
                          onClick={() => setMedicineModal({ item: null })}
                        >
                          + Add medicine
                        </button>
                      </div>

                      {medicines.length > 0 && (
                        <div className="consult-table-wrap">
                          <table className="consult-med-table">
                            <thead>
                              <tr>
                                <th>Medicine</th>
                                <th>Dosage</th>
                                <th>Frequency</th>
                                <th>Food</th>
                                <th>Duration</th>
                                <th>Qty</th>
                                <th>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {medicines.map((m) => (
                                <tr key={m.id}>
                                  <td>
                                    <span className="consult-med-name">
                                      {m.name}
                                    </span>
                                    {m.route && m.route !== "Oral" && (
                                      <small>{m.route}</small>
                                    )}
                                    {m.instructions && (
                                      <small>{m.instructions}</small>
                                    )}
                                  </td>
                                  <td>{m.dosage}</td>
                                  <td>{m.frequency}</td>
                                  <td>
                                    {m.food ? (
                                      <span className="consult-badge">
                                        {m.food}
                                      </span>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td>{m.duration}</td>
                                  <td>{m.quantity || "—"}</td>
                                  <td>
                                    <span className="consult-row-actions">
                                      <button
                                        type="button"
                                        className="is-edit"
                                        disabled={closed}
                                        onClick={() =>
                                          setMedicineModal({ item: m })
                                        }
                                        aria-label={`Edit ${m.name}`}
                                        title="Edit"
                                      >
                                        <svg
                                          viewBox="0 0 24 24"
                                          width="16"
                                          height="16"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          aria-hidden="true"
                                        >
                                          <path d="M12 20h9" />
                                          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                                        </svg>
                                      </button>
                                      <button
                                        type="button"
                                        className="is-delete"
                                        disabled={closed}
                                        onClick={() => removeMedicine(m)}
                                        aria-label={`Remove ${m.name}`}
                                        title="Remove"
                                      >
                                        <svg
                                          viewBox="0 0 24 24"
                                          width="16"
                                          height="16"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          aria-hidden="true"
                                        >
                                          <path d="M3 6h18" />
                                          <path d="M8 6V4h8v2" />
                                          <path d="M6 6l1 14h10l1-14" />
                                          <path d="M10 11v5M14 11v5" />
                                        </svg>
                                      </button>
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* Investigations */}
                <section className="consult-panel">
                  <button
                    type="button"
                    className="consult-panel-heading"
                    onClick={() => toggleSection("investigations")}
                    aria-expanded={openSections.investigations}
                  >
                    <span className="consult-panel-icon">▣</span>
                    <span className="consult-panel-title">
                      <strong>Investigations</strong>
                      <small>Order any tests required</small>
                    </span>
                    <span className="consult-chevron" aria-hidden="true">
                      <Chevron open={openSections.investigations} />
                    </span>
                  </button>

                  {openSections.investigations && (
                    <div className="consult-panel-body">
                      <div className="consult-coming-soon">
                        Blood tests, urine tests, X-ray and scan orders will
                        appear here.
                      </div>
                    </div>
                  )}
                </section>

                {/* Follow-up */}
                <section className="consult-panel">
                  <button
                    type="button"
                    className="consult-panel-heading"
                    onClick={() => toggleSection("followup")}
                    aria-expanded={openSections.followup}
                  >
                    <span className="consult-panel-icon">▦</span>
                    <span className="consult-panel-title">
                      <strong>Follow-up / Revisit</strong>
                      <small>Set revisit date and instructions</small>
                    </span>
                    <span className="consult-chevron" aria-hidden="true">
                      <Chevron open={openSections.followup} />
                    </span>
                  </button>

                  {openSections.followup && (
                    <div className="consult-panel-body vr-pill-form">
                      <div className="field">
                        <label htmlFor="consult-revisit-date">Revisit date</label>
                        <div className="vr-date">
                          <svg
                            className="vr-date-icon"
                            viewBox="0 0 24 24"
                            width="18"
                            height="18"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <rect x="3" y="5" width="18" height="16" rx="2" />
                            <path d="M3 10h18M8 3v4M16 3v4" />
                          </svg>
                          <input
                            id="consult-revisit-date"
                            type="date"
                            value={revisitDate}
                            onChange={(e) => setRevisitDate(e.target.value)}
                          />
                          <svg
                            className="vr-date-chevron"
                            viewBox="0 0 24 24"
                            width="18"
                            height="18"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M6 9l6 6 6-6" />
                          </svg>
                        </div>
                      </div>

                      <div className="field">
                        <label htmlFor="consult-revisit-type">Follow-up type</label>
                        <select
                          id="consult-revisit-type"
                          value={revisitType}
                          onChange={(e) => setRevisitType(e.target.value)}
                        >
                          {REVISIT_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label htmlFor="consult-revisit-notes">
                          Follow-up instructions
                        </label>
                        <AutoTextarea
                          id="consult-revisit-notes"
                          placeholder="Enter follow-up instructions..."
                          value={revisitNotes}
                          onChange={(e) => setRevisitNotes(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                </section>

                <div className="consult-bottom-actions vr-noprint">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => toast("Draft saved in this screen only")}
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      toast("Prescription UI is ready for API integration")
                    }
                  >
                    Save Prescription
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={closed}
                    onClick={() =>
                      toast("Connect visit completion API to complete this visit")
                    }
                  >
                    Save &amp; Complete Visit
                  </button>
                </div>
              </main>

              {/* Prescription preview */}
              <aside className="consult-preview-column">
                <section className="consult-preview-card">
                  <div className="consult-preview-heading">
                    <strong>Prescription Preview</strong>
                    <button
                      type="button"
                      className="vr-noprint"
                      onClick={() => window.print()}
                    >
                      View / Print
                    </button>
                  </div>

                  <div className="consult-prescription-paper">
                    <div className="consult-brand">
                      <span>✚</span>
                      <strong>HealthCare</strong>
                      <small>Hospital Management System</small>
                    </div>

                    <div className="consult-paper-rule" />
                    <h4>DOCTOR'S PRESCRIPTION</h4>

                    <dl>
                      <dt>Patient</dt>
                      <dd>{name}</dd>
                      <dt>Visit Date</dt>
                      <dd>{formatDate(visit.visitDate)}</dd>
                      <dt>Age / Gender</dt>
                      <dd>
                        {age || "—"} / {visit.gender || "—"}
                      </dd>
                      <dt>Visit ID</dt>
                      <dd>{visit.visitNumber || visit.visitId || "—"}</dd>
                    </dl>

                    <div className="consult-preview-section">
                      <strong>Complaints</strong>
                      <p>{chiefComplaints.problem || "No complaints entered"}</p>
                    </div>

                    <div className="consult-preview-section">
                      <strong>Duration</strong>
                      <p>{durationText || "Not entered"}</p>
                    </div>

                    <div className="consult-preview-section">
                      <strong>Medical History</strong>
                      <p>{chiefComplaints.medicalHistory || "Not entered"}</p>
                    </div>

                    <div className="consult-preview-section">
                      <strong>Diagnosis</strong>
                      <p>{chiefComplaints.diagnosis || "Not entered"}</p>
                    </div>

                    <div className="consult-preview-section">
                      <strong>Medicines</strong>
                      {medicines.length === 0 ? (
                        <p>Medicines will appear here after they are added.</p>
                      ) : (
                        <ol className="consult-rx-list">
                          {medicines.map((m) => (
                            <li key={m.id}>
                              <span className="consult-rx-name">
                                {m.name}
                                {m.quantity ? ` (Qty ${m.quantity})` : ""}
                              </span>
                              <span className="consult-rx-dose">
                                {medicineLine(m)}
                              </span>
                              {m.instructions && (
                                <span className="consult-rx-dose">
                                  {m.instructions}
                                </span>
                              )}
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>

                    <div className="consult-preview-section">
                      <strong>Doctor's Advice</strong>
                      <p>{chiefComplaints.doctorNotes || "Not entered"}</p>
                    </div>

                    <div className="consult-preview-section">
                      <strong>Revisit</strong>
                      <p>
                        {revisitDate
                          ? formatDate(`${revisitDate}T00:00:00`)
                          : "Not scheduled"}
                        {revisitDate && revisitType ? ` · ${revisitType}` : ""}
                      </p>
                      {revisitNotes && <p>{revisitNotes}</p>}
                    </div>

                    <div className="consult-doctor-sign">
                      Dr. {visit.doctorName || "—"}
                      <span>Doctor's signature</span>
                    </div>
                  </div>
                </section>
              </aside>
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

      {medicineModal && (
        <MedicineModal
          initial={medicineModal.item}
          onClose={() => setMedicineModal(null)}
          onSave={saveMedicine}
        />
      )}
    </div>
  );
}

/* ---------------- Textarea that grows with its content (nothing is ever hidden) ---------------- */

function AutoTextarea({ value, rows = 1, maxHeight = 360, className, ...props }) {
  const ref = useRef(null);

  // Runs on every change and also when the panel re-opens with existing text.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    el.style.height = "auto";
    const cs = window.getComputedStyle(el);
    const border =
      cs.boxSizing === "border-box"
        ? parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth)
        : 0;
    const full = el.scrollHeight + border;

    el.style.height = `${Math.min(full, maxHeight)}px`;
    el.style.overflowY = full > maxHeight ? "auto" : "hidden";
  }, [value, maxHeight]);

  return (
    <textarea
      ref={ref}
      rows={rows}
      value={value}
      className={`consult-auto-grow ${className || ""}`.trim()}
      {...props}
    />
  );
}

/* ---------------- Vital sign icon for the examination tiles ---------------- */

function VitalIcon({ code, name }) {
  const key = `${code} ${name}`.toLowerCase();

  let kind = "pulse";
  let color = "#108b80";
  if (/spo2|oxygen|saturation/.test(key)) {
    kind = "drop";
    color = "#2f8fe0";
  } else if (/\bbp\b|pressure|sugar|glucose/.test(key)) {
    kind = "drop";
    color = "#e0453a";
  } else if (/heart|pulse/.test(key)) {
    kind = "heart";
    color = "#e0453a";
  } else if (/temp/.test(key)) {
    kind = "temp";
    color = "#2f8fe0";
  } else if (/weight/.test(key)) {
    kind = "weight";
    color = "#2f8fe0";
  } else if (/resp/.test(key)) {
    kind = "lungs";
    color = "#2f8fe0";
  } else if (/height/.test(key)) {
    kind = "height";
  }

  const common = {
    viewBox: "0 0 24 24",
    width: 22,
    height: 22,
    "aria-hidden": true,
    style: { color },
  };
  const stroke = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  let shape;
  switch (kind) {
    case "drop":
      shape = (
        <path
          fill="currentColor"
          d="M12 3s6 6.2 6 10.5A6 6 0 0 1 6 13.5C6 9.2 12 3 12 3z"
        />
      );
      break;
    case "heart":
      shape = (
        <path
          fill="currentColor"
          d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"
        />
      );
      break;
    case "temp":
      shape = <path {...stroke} d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0z" />;
      break;
    case "weight":
      shape = (
        <g {...stroke}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M8 9a4 4 0 0 1 8 0" />
          <path d="M12 9l1.5-1.5" />
        </g>
      );
      break;
    case "lungs":
      shape = (
        <path
          {...stroke}
          d="M9 4v8c0 3-1 5-3 5s-3-1.5-3-3.5C3 10 5.5 5 9 4zM15 4v8c0 3 1 5 3 5s3-1.5 3-3.5C21 10 18.5 5 15 4z"
        />
      );
      break;
    case "height":
      shape = <path {...stroke} d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" />;
      break;
    default:
      shape = <path {...stroke} d="M3 12h4l2-6 4 12 2-6h6" />;
  }

  return (
    <span className="consult-vital-icon">
      <svg {...common}>{shape}</svg>
    </span>
  );
}

/* ---------------- Add / edit medicine modal ---------------- */

function MedicineModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    ...EMPTY_MEDICINE,
    ...(initial || {}),
  }));
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();

    if (!form.medicineId) return setError("Select the medicine.");
    if (!form.dosage) return setError("Select the dosage.");
    if (!form.frequency) return setError("Select how often to take it.");
    if (!form.duration) return setError("Select the duration.");

    const qty = form.quantity === "" ? "" : Number(form.quantity);
    if (qty !== "" && (Number.isNaN(qty) || qty < 1)) {
      return setError("Quantity must be 1 or more.");
    }

    setError("");
    onSave({
      ...form,
      id: initial?.id || newId(),
      medicineId: Number(form.medicineId),
      name: form.name.trim(),
      quantity: qty === "" ? "" : String(qty),
      instructions: form.instructions.trim(),
    });
  };

  const select = (id, label, field, options, placeholder) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={form[field]} onChange={set(field)}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="app-modal-overlay">
      <div
        className="app-modal"
        style={{ width: "min(640px, 94vw)", maxWidth: "94vw" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="medicine-title"
      >
        <form onSubmit={submit}>
          <div className="app-modal-header">
            <div className="vr-modal-title">
              <h2 id="medicine-title">
                {initial ? "Edit Medicine" : "Add Medicine"}
              </h2>
              <span className="vr-badge">Prescription</span>
            </div>
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          <div className="app-modal-body vr-pill-form">
            {/* Medicine name dropdown: value = medicine id, label = medicine name */}
            <div className="field">
              <label htmlFor="med-name">Medicine name</label>
              <select
                id="med-name"
                autoFocus
                value={form.medicineId}
                onChange={(e) => {
                  const id = e.target.value;
                  const med = MEDICINE_OPTIONS.find((o) => String(o.id) === id);
                  setForm((f) => ({
                    ...f,
                    medicineId: id,
                    name: med ? med.name : "",
                  }));
                }}
              >
                <option value="">Select medicine</option>
                {MEDICINE_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="vr-two-col">
              {select("med-dosage", "Dosage", "dosage", DOSAGE_OPTIONS, "Select dosage")}
              {select("med-route", "Route", "route", ROUTE_OPTIONS)}
            </div>

            <div className="vr-two-col">
              {select(
                "med-frequency",
                "Frequency",
                "frequency",
                FREQUENCY_OPTIONS,
                "Select frequency"
              )}
              {select(
                "med-food",
                "Food instruction",
                "food",
                FOOD_OPTIONS,
                "Select food instruction"
              )}
            </div>

            <div className="vr-two-col">
              {select(
                "med-duration",
                "Duration",
                "duration",
                MEDICINE_DURATION_OPTIONS,
                "Select duration"
              )}
              <div className="field">
                <label htmlFor="med-qty">Quantity</label>
                <input
                  id="med-qty"
                  type="number"
                  min="1"
                  inputMode="numeric"
                  placeholder="E.g. 6"
                  value={form.quantity}
                  onChange={set("quantity")}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="med-notes">Special instructions</label>
              <AutoTextarea
                id="med-notes"
                placeholder="E.g. Take with sufficient water."
                value={form.instructions}
                onChange={set("instructions")}
              />
            </div>

            {error && <div className="error-text">{error}</div>}
          </div>

          <div className="app-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {initial ? "Save changes" : "Add to prescription"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------------- Chevron icon (SVG so it centres perfectly) ---------------- */

function Chevron({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        display: "block",
        transform: open ? "rotate(180deg)" : "none",
        transition: "transform .2s ease",
      }}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/* ---------------- Collapsible panel with one text box (Diagnosis, Doctor's Notes) ---------------- */

function TextPanel({
  icon,
  title,
  subtitle,
  placeholder,
  value,
  onChange,
  open,
  onToggle,
  id,
  rows = 3,
}) {
  return (
    <section className="consult-panel">
      <button
        type="button"
        className="consult-panel-heading"
        onClick={onToggle}
        aria-expanded={open}
      >
        <span className="consult-panel-icon">{icon}</span>
        <span className="consult-panel-title">
          <strong>{title}</strong>
          <small>{subtitle}</small>
        </span>
        <span className="consult-chevron" aria-hidden="true">
          <Chevron open={open} />
        </span>
      </button>

      {open && (
        <div className="consult-panel-body">
          <div className="field">
            <AutoTextarea
              id={id}
              aria-label={title}
              rows={rows}
              placeholder={placeholder}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              autoFocus
            />
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------------- Vital signs modal ---------------- */

function VitalsModal({ master, current, saving, error, onClose, onSubmit }) {
  const [selected, setSelected] = useState(
    () => new Set(current.map((v) => v.id))
  );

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

  const toggle = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const chosen = master.filter((m) => selected.has(m.id));

  const submit = (e) => {
    e.preventDefault();
    if (saving) return;

    const raw = {};
    chosen.forEach((m) => {
      raw[m.id] = String(values[m.id] ?? "").trim();
    });

    // Calculate BMI from height and weight if BMI is selected but blank.
    const byCode = Object.fromEntries(master.map((m) => [m.code, m]));
    const { BMI: bmi, HEIGHT: height, WEIGHT: weight } = byCode;

    if (
      bmi &&
      selected.has(bmi.id) &&
      raw[bmi.id] === "" &&
      height &&
      weight &&
      raw[height.id] &&
      raw[weight.id]
    ) {
      const meters = Number(raw[height.id]) / 100;
      const kg = Number(raw[weight.id]);
      if (meters > 0 && kg > 0) {
        raw[bmi.id] = (kg / (meters * meters)).toFixed(1);
      }
    }

    const entries = [];

    for (const m of chosen) {
      const text = raw[m.id];
      if (text === "") continue;

      const n = Number(text);
      if (
        Number.isNaN(n) ||
        (m.min !== null && n < m.min) ||
        (m.max !== null && n > m.max)
      ) {
        setLocalError(
          `${m.name} must be between ${m.min ?? "…"} and ${
            m.max ?? "…"
          } ${m.unit}.`
        );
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
    <div
      className="app-modal-overlay"
      onClick={() => !saving && onClose()}
    >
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
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              disabled={saving}
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          <div className="app-modal-body vr-pill-form">
            {master.length === 0 ? (
              <div className="vr-placeholder">
                No vital signs are set up yet. Run the vitals SQL script to add
                the master list.
              </div>
            ) : (
              <>
                <div className="vr-check-title">
                  Select the vital signs to record
                </div>

                <div className="vr-check-grid">
                  {master.map((m) => (
                    <label
                      className={`vr-check ${selected.has(m.id) ? "on" : ""}`}
                      key={m.id}
                    >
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
                          placeholder={
                            m.code === "BMI" ? "Auto from height & weight" : ""
                          }
                          onChange={(e) =>
                            setValues((v) => ({
                              ...v,
                              [m.id]: e.target.value,
                            }))
                          }
                          disabled={saving}
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="vr-note">
                  Vital signs you leave unticked stay unchanged.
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
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || master.length === 0}
            >
              {saving ? "Saving…" : "Save vitals"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}