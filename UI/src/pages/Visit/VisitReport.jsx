import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import {
  Activity,
  Calendar,
  ChevronDown,
  Droplet,
  Heart,
  Pencil,
  Ruler,
  Scale,
  Thermometer,
  Trash2,
  Wind,
} from "lucide-react";

import {
  getVisit,
  getVisitVitals,
  saveVisitVitalList,
} from "../../api/visitApi";
import { getVitalMaster } from "../../api/vitalApi";
import { getMedicines } from "../../api/medicineMasterApi";
import {
  createPrescription,
  deletePrescription,
  getPrescriptionsByVisit,
  updatePrescription,
} from "../../api/prescriptionApi.js";
import {
  createConsultation,
  getConsultationByVisit,
  updateConsultation,
} from "../../api/consultationApi";
import {
  createInvestigation,
  deleteInvestigation,
  getInvestigationsByVisit,
} from "../../api/investigationApi";
import { getErrorMessage } from "../../utils/getErrorMessage";
import InvestigationModal, { formatPrice } from "./InvestigationModal";

import "../../styles.css";
// Put prescription-print.css in the same folder as this file (print + alignment styles).
//import "./prescription-print.css";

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

// The buttons send these. The stored procedure turns "Completed" into
// "Completed(Followup)" when a follow-up type is given.
const CONSULT_STATUS = {
  draft: "Draft",
  prescribed: "Prescribed",
  completed: "Completed",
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
    patientCode: pick(v, "patientCode", "PatientCode", "mrn", "MRN"),
    gender: pick(v, "gender", "Gender"),
    dateOfBirth: pick(v, "dateOfBirth", "DateOfBirth"),
    mobileNumber: pick(v, "mobileNumber", "MobileNumber"),
    patientId: pick(v, "patientId", "PatientId"),
    doctorId: pick(v, "doctorId", "DoctorId"),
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

// API consultation row -> shape used by the form
function normalizeConsultation(c) {
  return {
    id: pick(c, "consultationId", "ConsultationId", "id", "Id"),
    status: pick(c, "status", "Status"),
    problem: pick(c, "chiefComplaint", "ChiefComplaint"),
    durationValue: String(
      pick(c, "complaintDurationValue", "ComplaintDurationValue")
    ),
    durationUnit:
      pick(c, "complaintDurationUnit", "ComplaintDurationUnit") || "days",
    medicalHistory: pick(c, "medicalHistory", "MedicalHistory"),
    diagnosis: pick(c, "diagnosis", "Diagnosis"),
    doctorNotes: pick(c, "doctorNotes", "DoctorNotes"),
    revisitDate: String(pick(c, "revisitDate", "RevisitDate")).slice(0, 10),
    followUpType: pick(c, "followUpType", "FollowUpType"),
    followUpInstructions: pick(
      c,
      "followUpInstructions",
      "FollowUpInstructions"
    ),
  };
}

// "Paracetamol 500 mg Tablet" = name + strength + unit + type (+ (generic) if different)
const escapeRegex = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function medicineLabel({ name, strength, unit, type, generic }) {
  const compact = (t) => String(t).toLowerCase().replace(/\s+/g, "");
  const clean = (v) => (v === null || v === undefined ? "" : String(v).trim());

  let base = clean(name);
  const strengthValue = clean(strength);
  const unitText = clean(unit);
  const typeText = clean(type);
  const genericText = clean(generic);

  // Remove a strength already typed at the end of the name
  // (e.g. "Paracetamol 500" or "Paracetamol 500 mg"), so it is not repeated.
  if (strengthValue) {
    const tail = new RegExp(
      `\\s*${escapeRegex(strengthValue)}\\s*${unitText ? `(?:${escapeRegex(unitText)})?` : ""}\\s*$`,
      "i"
    );
    const stripped = base.replace(tail, "").trim();
    if (stripped) base = stripped;
  }

  const parts = [base];
  if (strengthValue || unitText) {
    parts.push([strengthValue, unitText].filter(Boolean).join(" "));
  }

  // medicine type (Tablet, Syrup...) unless the name already says it
  if (typeText && !compact(base).includes(compact(typeText))) {
    parts.push(typeText);
  }

  let label = parts.filter(Boolean).join(" ");

  // generic name in brackets only when it is not already part of the name
  if (genericText && !compact(base).includes(compact(genericText))) {
    label += ` (${genericText})`;
  }
  return label;
}

function normalizeMedicine(m) {
  const active = pick(m, "isActive", "IsActive");
  const name = pick(m, "medicineName", "MedicineName", "name", "Name");
  const strength = pick(m, "strength", "Strength", "strengthValue", "StrengthValue");
  const unit = pick(
    m,
    "unit",
    "Unit",
    "unitName",
    "UnitName",
    "strengthUnit",
    "StrengthUnit",
    "uom",
    "UOM"
  );
  const type = pick(
    m,
    "medicineType",
    "MedicineType",
    "typeName",
    "TypeName",
    "medicineTypeName",
    "MedicineTypeName",
    "dosageForm",
    "DosageForm",
    "form",
    "Form",
    "type",
    "Type"
  );
  const generic = pick(m, "genericName", "GenericName");

  return {
    id: pick(m, "medicineId", "MedicineId", "id", "Id"),
    code: pick(m, "medicineCode", "MedicineCode"),
    name: medicineLabel({ name, strength, unit, type, generic }),
    // treat a missing flag as active
    active:
      active === "" ? true : active === true || active === 1 || active === "true",
  };
}

// API prescription row -> shape used by the table, preview and modal
function normalizePrescription(p) {
  const qty = pick(p, "quantity", "Quantity");
  return {
    id: pick(p, "prescriptionId", "PrescriptionId"),
    medicineId: pick(p, "medicineId", "MedicineId"),
    name: pick(p, "medicineName", "MedicineName"),
    dosage: pick(p, "dosage", "Dosage"),
    route: pick(p, "route", "Route"),
    frequency: pick(p, "frequency", "Frequency"),
    food: pick(p, "foodInstruction", "FoodInstruction"),
    duration: pick(p, "duration", "Duration"),
    quantity: qty === "" ? "" : String(qty),
    instructions: pick(p, "specialInstructions", "SpecialInstructions"),
  };
}

// API investigation row -> shape used by the table, preview and popup.
// Every row comes from the database, so investigationId is always set.
function normalizeInvestigation(i) {
  return {
    investigationId: pick(i, "investigationId", "InvestigationId"),
    id: pick(i, "testId", "TestId"),
    name: pick(i, "testName", "TestName"),
    category:
      String(
        pick(i, "categoryName", "CategoryName", "testCategory", "TestCategory")
      ).trim() || "Others",
    code: pick(i, "testCode", "TestCode"),
    price: Number(pick(i, "price", "Price", "amount", "Amount")) || 0,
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
};

// Handles "Completed" and "Completed(Followup)"
function statusMeta(status) {
  const key = String(status || "open").toLowerCase().replace(/[\s_-]/g, "");
  if (key.startsWith("completed")) {
    return {
      label: key.includes("followup") ? "Completed (Follow-up)" : "Completed",
      tone: "closed",
    };
  }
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
  const navigate = useNavigate();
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
    complaints: false,
    diagnosis: false,
    notes: false,
    examination: true,
    medicines: false,
    investigations: false,
    followup: false,
  });

  const [revisitDate, setRevisitDate] = useState("");
  const [revisitType, setRevisitType] = useState(""); // empty = no follow-up type
  const [revisitNotes, setRevisitNotes] = useState("");

  // Consultation record (saved in the Consultation API)
  const [consultationId, setConsultationId] = useState(null);
  const [consultationStatus, setConsultationStatus] = useState("");
  const [consultSaving, setConsultSaving] = useState(false);
  const [consultationError, setConsultationError] = useState("");

  const [medicines, setMedicines] = useState([]);
  const [medicinesError, setMedicinesError] = useState("");
  const [medicineModal, setMedicineModal] = useState(null); // null | { item }

  // Investigations of this visit. Like medicines, every change is saved at once.
  const [investigations, setInvestigations] = useState([]);
  const [investigationsError, setInvestigationsError] = useState("");
  const [investigationModal, setInvestigationModal] = useState(null); // null | { category }

  // Medicine master list for the "Medicine name" dropdown
  const [medicineOptions, setMedicineOptions] = useState([]);
  const [medicineOptionsLoading, setMedicineOptionsLoading] = useState(true);
  const [medicineOptionsError, setMedicineOptionsError] = useState("");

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

  // Saved consultation of this visit (404 = nothing saved yet)
  const loadConsultation = useCallback(async () => {
    if (!visitId) return;
    try {
      const res = await getConsultationByVisit(visitId);
      const c = normalizeConsultation(res.data);
      setConsultationId(c.id || null);
      setConsultationStatus(c.status);
      setChiefComplaints({
        problem: c.problem,
        durationValue: c.durationValue,
        durationUnit: c.durationUnit,
        medicalHistory: c.medicalHistory,
        diagnosis: c.diagnosis,
        doctorNotes: c.doctorNotes,
      });
      setRevisitDate(c.revisitDate);
      setRevisitType(c.followUpType || "");
      setRevisitNotes(c.followUpInstructions);
      setConsultationError("");
    } catch (err) {
      if (err?.response?.status === 404) {
        setConsultationId(null);
        setConsultationStatus("");
        return;
      }
      setConsultationError(getErrorMessage(err));
    }
  }, [visitId]);

  useEffect(() => {
    loadConsultation();
  }, [loadConsultation]);

  // Prescribed medicines of this visit (saved in tbl_Prescription)
  const loadPrescriptions = useCallback(async () => {
    if (!visitId) return;
    try {
      const res = await getPrescriptionsByVisit(visitId);
      setMedicines(toArray(res.data).map(normalizePrescription));
      setMedicinesError("");
    } catch (err) {
      setMedicinesError(getErrorMessage(err));
    }
  }, [visitId]);

  useEffect(() => {
    loadPrescriptions();
  }, [loadPrescriptions]);

  // Investigations of this visit (saved in tbl_Investigation)
  const loadInvestigations = useCallback(async () => {
    if (!visitId) return;
    try {
      const res = await getInvestigationsByVisit(visitId);
      setInvestigations(toArray(res.data).map(normalizeInvestigation));
      setInvestigationsError("");
    } catch (err) {
      if (err?.response?.status === 404) {
        setInvestigations([]);
        return;
      }
      setInvestigationsError(getErrorMessage(err));
    }
  }, [visitId]);

  useEffect(() => {
    loadInvestigations();
  }, [loadInvestigations]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setMedicineOptionsLoading(true);
      setMedicineOptionsError("");
      try {
        const res = await getMedicines();
        if (cancelled) return;
        const list = toArray(res.data)
          .map(normalizeMedicine)
          .filter((m) => m.id !== "" && m.name && m.active)
          .sort((a, b) => a.name.localeCompare(b.name));
        setMedicineOptions(list);
      } catch (err) {
        if (!cancelled) setMedicineOptionsError(getErrorMessage(err));
      } finally {
        if (!cancelled) setMedicineOptionsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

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

  // Completed = "Completed" or "Completed(Followup)"
  const isCompleted = String(consultationStatus)
    .toLowerCase()
    .startsWith("completed");
  const status = isCompleted
    ? statusMeta(consultationStatus)
    : statusMeta(visit.status);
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

  // Rows for the table / preview: show the full medicine label from the dropdown list
  const medicineRows = medicines.map((m) => ({
    ...m,
    name:
      medicineOptions.find((o) => String(o.id) === String(m.medicineId))?.name ||
      m.name,
  }));

  const investigationTotal = investigations.reduce((sum, t) => sum + t.price, 0);

  /* ---------- Consultation helpers ---------- */

  const buildConsultBody = (consultStatus) => ({
    chiefComplaint: chiefComplaints.problem.trim() || null,
    complaintDurationValue: toNumberOrNull(chiefComplaints.durationValue),
    complaintDurationUnit: chiefComplaints.durationValue
      ? chiefComplaints.durationUnit
      : null,
    medicalHistory: chiefComplaints.medicalHistory.trim() || null,
    diagnosis: chiefComplaints.diagnosis.trim() || null,
    doctorNotes: chiefComplaints.doctorNotes.trim() || null,
    revisitDate: revisitDate || null,
    followUpType: revisitType || null, // empty type is saved as NULL
    followUpInstructions: revisitNotes.trim() || null,
    status: consultStatus,
  });

  // Create the consultation (as Draft) if it does not exist yet. Returns its id.
  const ensureConsultationId = async () => {
    if (consultationId) return consultationId;

    if (!visit.patientId || !visit.doctorId) {
      throw new Error("Patient or doctor is missing for this visit.");
    }

    const res = await createConsultation({
      visitId: Number(visit.visitId),
      patientId: Number(visit.patientId),
      doctorId: Number(visit.doctorId),
      ...buildConsultBody(CONSULT_STATUS.draft),
    });

    let id = normalizeConsultation(res?.data).id;
    if (!id) {
      // API did not return the row, so read it back
      const again = await getConsultationByVisit(visitId);
      id = normalizeConsultation(again.data).id;
    }

    setConsultationId(id);
    return id;
  };

  /* ---------- Medicines (tbl_Prescription) ---------- */

  // Called by the modal. Throws on failure so the modal can show the message.
  const saveMedicine = async (entry) => {
    const body = {
      medicineId: entry.medicineId,
      dosage: entry.dosage || null,
      route: entry.route || null,
      frequency: entry.frequency || null,
      foodInstruction: entry.food || null,
      duration: entry.duration || null,
      quantity: entry.quantity ? Number(entry.quantity) : null,
      specialInstructions: entry.instructions || null,
    };

    if (entry.id) {
      await updatePrescription(entry.id, body);
    } else {
      if (!visit.patientId || !visit.doctorId) {
        throw new Error("Patient or doctor is missing for this visit.");
      }
      const cid = await ensureConsultationId(); // consultationId is passed here
      await createPrescription({
        visitId: Number(visit.visitId),
        consultationId: Number(cid),
        patientId: Number(visit.patientId),
        doctorId: Number(visit.doctorId),
        ...body,
      });
    }

    await loadPrescriptions();
    setMedicineModal(null);
    toast(entry.id ? "Medicine updated" : "Medicine added");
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

    try {
      await deletePrescription(m.id);
      await loadPrescriptions();
      toast("Medicine removed");
    } catch (err) {
      Swal.fire({ icon: "error", title: "Could not remove", text: getErrorMessage(err) });
    }
  };

  /* ---------- Investigations (tbl_Investigation) ---------- */

  const removeInvestigation = async (t) => {
    const result = await Swal.fire({
      icon: "warning",
      title: `Remove ${t.name}?`,
      text: "This removes the test from the investigations.",
      showCancelButton: true,
      confirmButtonText: "Yes, remove",
      confirmButtonColor: "#dc2626",
    });
    if (!result.isConfirmed) return;

    try {
      await deleteInvestigation(t.investigationId);
      await loadInvestigations();
      toast("Investigation removed");
    } catch (err) {
      Swal.fire({ icon: "error", title: "Could not remove", text: getErrorMessage(err) });
    }
  };

  // Called by the popup: unticked tests are deleted, newly ticked tests are saved at once.
  const applyInvestigationSelection = async (list) => {
    const removed = investigations.filter(
      (o) => !list.some((n) => String(n.id) === String(o.id))
    );
    const added = list.filter(
      (n) => !investigations.some((o) => String(o.id) === String(n.id))
    );

    try {
      await Promise.all(
        removed.map((o) => deleteInvestigation(o.investigationId))
      );

      if (added.length > 0) {
        if (!visit.patientId || !visit.doctorId) {
          throw new Error("Patient or doctor is missing for this visit.");
        }
        const cid = await ensureConsultationId();
        await createInvestigation({
          consultationId: Number(cid),
          testIds: added.map((t) => Number(t.id)),
        });
      }

      await loadInvestigations();
      setInvestigationModal(null);
      toast("Investigations updated");
    } catch (err) {
      Swal.fire({ icon: "error", title: "Could not update", text: getErrorMessage(err) });
    }
  };

  /* ---------- Save consultation ---------- */

  // Returns true when saved, false when it failed (so callers can decide what to do next)
  const saveConsultation = async (consultStatus, successMessage) => {
    if (consultSaving) return false;
    setConsultationError("");
    setConsultSaving(true);

    try {
      const body = buildConsultBody(consultStatus);
      let cid = consultationId;

      if (!cid) {
        cid = await ensureConsultationId(); // creates it as Draft
      }
      await updateConsultation(cid, body); // applies the real status and form values

      await loadConsultation();
      if (consultStatus === CONSULT_STATUS.completed) await load(); // refresh visit status
      toast(successMessage);
      return true;
    } catch (err) {
      setConsultationError(getErrorMessage(err));
      return false;
    } finally {
      setConsultSaving(false);
    }
  };

  const completeVisit = async () => {
    if (!chiefComplaints.diagnosis.trim()) {
      setConsultationError("Enter a diagnosis before completing the visit.");
      setOpenSections((s) => ({ ...s, diagnosis: true }));
      return;
    }
    const result = await Swal.fire({
      icon: "question",
      title: "Complete this visit?",
      text: "The consultation, prescription and investigations will be saved and the visit closed.",
      showCancelButton: true,
      confirmButtonText: "Yes, complete",
    });
    if (!result.isConfirmed) return;

    const ok = await saveConsultation(CONSULT_STATUS.completed, "Visit completed");
    if (ok) {
      sessionStorage.removeItem("currentVisitId");
      navigate("/appointments"); // go back to the appointments list
    }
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
                ["Investigations", investigations.length > 0],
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
                          className="btn btn-secondary vr-noprint"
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
                              <Calendar
                                className="consult-spin-icon"
                                size={16}
                                aria-hidden="true"
                              />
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
                          onClick={() => setMedicineModal({ item: null })}
                        >
                          + Add medicine
                        </button>
                      </div>

                      {medicinesError && (
                        <div className="error-text">{medicinesError}</div>
                      )}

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
                              {medicineRows.map((m) => (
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
                                        onClick={() =>
                                          setMedicineModal({ item: m })
                                        }
                                        aria-label={`Edit ${m.name}`}
                                        title="Edit"
                                      >
                                        <Pencil size={16} aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        className="is-delete"
                                        onClick={() => removeMedicine(m)}
                                        aria-label={`Remove ${m.name}`}
                                        title="Remove"
                                      >
                                        <Trash2 size={16} aria-hidden="true" />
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
                      <div className="consult-inline-actions">
                        <span>
                          {investigations.length
                            ? `${investigations.length} ${
                                investigations.length === 1 ? "test" : "tests"
                              } added · ${formatPrice(investigationTotal)}`
                            : "No investigations added yet"}
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() =>
                            setInvestigationModal({ category: null })
                          }
                        >
                          + Add investigation
                        </button>
                      </div>

                      {investigationsError && (
                        <div className="error-text">{investigationsError}</div>
                      )}

                      {investigations.length > 0 && (
                        <div className="consult-table-wrap">
                          <table className="consult-med-table">
                            <thead>
                              <tr>
                                <th>Test name</th>
                                <th>Category</th>
                                <th>Code</th>
                                <th>Price</th>
                                <th>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {investigations.map((t) => (
                                <tr key={t.investigationId}>
                                  <td>
                                    <span className="consult-med-name">
                                      {t.name}
                                    </span>
                                  </td>
                                  <td>{t.category}</td>
                                  <td>{t.code || "—"}</td>
                                  <td>{formatPrice(t.price)}</td>
                                  <td>
                                    <span className="consult-row-actions">
                                      <button
                                        type="button"
                                        className="is-edit"
                                        onClick={() =>
                                          setInvestigationModal({
                                            category: t.category,
                                          })
                                        }
                                        aria-label={`Edit ${t.name}`}
                                        title="Edit"
                                      >
                                        <Pencil size={16} aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        className="is-delete"
                                        onClick={() => removeInvestigation(t)}
                                        aria-label={`Remove ${t.name}`}
                                        title="Remove"
                                      >
                                        <Trash2 size={16} aria-hidden="true" />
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
                          <Calendar
                            className="vr-date-icon"
                            size={18}
                            aria-hidden="true"
                          />
                          <input
                            id="consult-revisit-date"
                            type="date"
                            value={revisitDate}
                            onChange={(e) => setRevisitDate(e.target.value)}
                          />
                          <ChevronDown
                            className="vr-date-chevron"
                            size={18}
                            strokeWidth={2.2}
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      <div className="field">
                        <label htmlFor="consult-revisit-type">Follow-up type</label>
                        <select
                          id="consult-revisit-type"
                          value={revisitType}
                          onChange={(e) => setRevisitType(e.target.value)}
                        >
                          <option value="">Select follow-up type</option>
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

                {consultationError && (
                  <div className="error-text vr-noprint">{consultationError}</div>
                )}

                <div className="consult-bottom-actions vr-noprint">
                  {!isCompleted && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={consultSaving}
                      onClick={() =>
                        saveConsultation(CONSULT_STATUS.draft, "Draft saved")
                      }
                    >
                      {consultSaving ? "Saving…" : "Save Draft"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={consultSaving}
                    onClick={() =>
                      saveConsultation(
                        isCompleted
                          ? CONSULT_STATUS.completed
                          : CONSULT_STATUS.prescribed,
                        "Prescription saved"
                      )
                    }
                  >
                    Save Prescription
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={consultSaving}
                    onClick={completeVisit}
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
                          {medicineRows.map((m) => (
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
                      <strong>Investigations</strong>
                      {investigations.length === 0 ? (
                        <p>Not entered</p>
                      ) : (
                        <>
                          <ol className="consult-rx-list">
                            {investigations.map((t) => (
                              <li
                                key={t.investigationId}
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  gap: 12,
                                }}
                              >
                                <span className="consult-rx-name">{t.name}</span>
                                <span
                                  style={{
                                    textAlign: "right",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {formatPrice(t.price)}
                                </span>
                              </li>
                            ))}
                          </ol>

                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginTop: 6,
                              paddingTop: 6,
                              borderTop: "1px solid #ddd",
                              fontWeight: 600,
                            }}
                          >
                            <span>Total</span>
                            <span>{formatPrice(investigationTotal)}</span>
                          </div>
                        </>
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
                        {revisitType ? ` · ${revisitType}` : ""}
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
          options={medicineOptions}
          loading={medicineOptionsLoading}
          loadError={medicineOptionsError}
          initial={medicineModal.item}
          onClose={() => setMedicineModal(null)}
          onSave={saveMedicine}
        />
      )}

      {investigationModal && (
        <InvestigationModal
          initial={investigations}
          initialCategory={investigationModal.category}
          onClose={() => setInvestigationModal(null)}
          onSave={applyInvestigationSelection}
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

  let Icon = Activity;
  let color = "#108b80";
  let filled = false;

  if (/spo2|oxygen|saturation/.test(key)) {
    Icon = Droplet;
    color = "#2f8fe0";
    filled = true;
  } else if (/\bbp\b|pressure|sugar|glucose/.test(key)) {
    Icon = Droplet;
    color = "#e0453a";
    filled = true;
  } else if (/heart|pulse/.test(key)) {
    Icon = Heart;
    color = "#e0453a";
    filled = true;
  } else if (/temp/.test(key)) {
    Icon = Thermometer;
    color = "#2f8fe0";
  } else if (/weight/.test(key)) {
    Icon = Scale;
    color = "#2f8fe0";
  } else if (/resp/.test(key)) {
    Icon = Wind;
    color = "#2f8fe0";
  } else if (/height/.test(key)) {
    Icon = Ruler;
  }

  return (
    <span className="consult-vital-icon">
      <Icon
        size={22}
        aria-hidden="true"
        style={{ color }}
        fill={filled ? "currentColor" : "none"}
      />
    </span>
  );
}

/* ---------------- Add / edit medicine modal ---------------- */

function MedicineModal({ initial, options, loading, loadError, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    ...EMPTY_MEDICINE,
    ...(initial || {}),
    medicineId: initial?.medicineId ? String(initial.medicineId) : "",
    quantity: initial?.quantity ? String(initial.quantity) : "",
  }));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!form.medicineId) return setError("Select the medicine.");
    if (!form.dosage) return setError("Select the dosage.");
    if (!form.frequency) return setError("Select how often to take it.");
    if (!form.duration) return setError("Select the duration.");

    const qty = form.quantity === "" ? "" : Number(form.quantity);
    if (qty !== "" && (Number.isNaN(qty) || qty < 1)) {
      return setError("Quantity must be 1 or more.");
    }

    setError("");
    setSaving(true);
    try {
      await onSave({
        ...form,
        id: initial?.id, // undefined when adding a new medicine
        medicineId: Number(form.medicineId),
        name: form.name.trim(),
        quantity: qty === "" ? "" : String(qty),
        instructions: form.instructions.trim(),
      });
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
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
            {/* Medicine name dropdown: value = medicine id, label = medicine name (from API) */}
            <div className="field">
              <label htmlFor="med-name">Medicine name</label>
              <select
                id="med-name"
                autoFocus
                disabled={loading}
                value={form.medicineId}
                onChange={(e) => {
                  const id = e.target.value;
                  const med = options.find((o) => String(o.id) === id);
                  setForm((f) => ({
                    ...f,
                    medicineId: id,
                    name: med ? med.name : "",
                  }));
                }}
              >
                <option value="">
                  {loading ? "Loading medicines…" : "Select medicine"}
                </option>
                {/* keeps the saved medicine visible when editing, even if it is inactive */}
                {form.medicineId &&
                  !options.some((o) => String(o.id) === String(form.medicineId)) && (
                    <option value={form.medicineId}>{form.name}</option>
                  )}
                {options.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              {loadError && <div className="error-text">{loadError}</div>}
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
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
                ? "Saving…"
                : initial
                ? "Save changes"
                : "Add to prescription"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------------- Chevron icon ---------------- */

function Chevron({ open }) {
  return (
    <ChevronDown
      size={20}
      strokeWidth={2.6}
      aria-hidden="true"
      style={{
        display: "block",
        transform: open ? "rotate(180deg)" : "none",
        transition: "transform .2s ease",
      }}
    />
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