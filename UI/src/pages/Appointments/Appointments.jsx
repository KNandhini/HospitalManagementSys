import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import {
  getAppointments,
  cancelAppointment,
  rescheduleAppointment,
} from "../../api/appointmentApi";
import { createVisit, getVisitByAppointment } from "../../api/visitApi";
import { getDoctors } from "../../api/doctorApi";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { useAuth } from "../../context/AuthContext";

import "../../styles.css";
//import "./AppointmentList.css";

/*
|--------------------------------------------------------------------------
| Appointments
|--------------------------------------------------------------------------
| All appointments in one table.
|   Filters : doctor, search (patient / MRN), tab (Today / Upcoming / Past / All),
|             a single date, and status.
|   Actions : Edit (reschedule), Cancel, Create Visit / Open visit / View visit.
| New appointments are booked from the Doctor Schedule grid (click an Available slot).
|
| Status rules
|   Completed            -> consultation finished, no follow-up type
|   Completed(Followup)  -> consultation finished, follow-up type has a value
|--------------------------------------------------------------------------
*/

const PAGE_SIZE = 10;

/* ---------- helpers ---------- */

const pad = (n) => String(n).padStart(2, "0");

function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDateLabel(iso) {
  if (!iso) return "—";
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// "14:30" -> "2:30 PM"
function formatTimeLabel(hhmm) {
  if (!hhmm) return "—";
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m || 0)} ${h >= 12 ? "PM" : "AM"}`;
}

// keeps names safe when they are placed inside a SweetAlert popup
const esc = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/* ---------- normalizers ---------- */

// date and time can arrive together (2026-10-12T10:30:00) or as two fields
function splitDateTime(a) {
  const rawDate = String(a.appointmentDate ?? a.AppointmentDate ?? a.date ?? a.Date ?? "");
  const rawTime = String(a.appointmentTime ?? a.AppointmentTime ?? a.time ?? a.Time ?? "");

  const date = rawDate.split("T")[0];
  const timeInDate = rawDate.includes("T") ? rawDate.split("T")[1].slice(0, 5) : "";

  let time = rawTime ? rawTime.slice(0, 5) : "";
  if ((!time || time === "00:00") && timeInDate && timeInDate !== "00:00") time = timeInDate;

  return { date, time };
}

function normalizeAppointment(a) {
  const { date, time } = splitDateTime(a);
  return {
    appointmentId: a.appointmentId ?? a.AppointmentId ?? a.id ?? a.Id,
    patientId: a.patientId ?? a.PatientId,
    doctorId: a.doctorId ?? a.DoctorId,
    patientName: a.patientName ?? a.PatientName ?? "",
    mrn: a.mrn ?? a.MRN ?? a.patientCode ?? a.PatientCode ?? "",
    doctorName: a.doctorName ?? a.DoctorName ?? "",
    reason: a.reason ?? a.Reason ?? "",
    status: a.status ?? a.Status ?? "Scheduled",
    // follow-up type of the consultation (e.g. "Review required"); empty when none
    followUpType: a.followUpType ?? a.FollowUpType ?? "",
    date,
    time,
  };
}

function normalizeDoctor(d) {
  const first = d.firstName ?? d.FirstName ?? "";
  const last = d.lastName ?? d.LastName ?? "";
  return {
    doctorId: d.doctorId ?? d.DoctorId ?? d.id ?? d.Id,
    name: `Dr. ${first} ${last}`.trim(),
    specialization: d.specialization ?? d.Specialization ?? "",
  };
}

/* ---------- status ---------- */

const STATUS_TONE = {
  scheduled: "scheduled",
  booked: "scheduled",
  confirmed: "scheduled",
  checkedin: "visit",
  inprogress: "visit",
  visitcreated: "visit",
  completed: "completed",
  cancelled: "cancelled",
  canceled: "cancelled",
};

const TONE_LABEL = {
  scheduled: "Scheduled",
  visit: "Visit created",
  completed: "Completed",
  cancelled: "Cancelled",
};

// inline style for the follow-up pill (no extra CSS file needed)
const FOLLOWUP_PILL_STYLE = { background: "#ccfbf1", color: "#0f766e" };

const normStatus = (status) =>
  String(status || "scheduled").toLowerCase().replace(/[\s_-]/g, "");

// "Completed" and "Completed(Followup)" both count as completed
function toneOf(status) {
  const key = normStatus(status);
  if (key.startsWith("completed")) return "completed";
  return STATUS_TONE[key] || "scheduled";
}

// Completed + follow-up type has a value  ->  follow-up.
// Works from the stored status ("Completed(Followup)") OR from the follow-up type,
// so the list is correct even if the appointment row was never updated in the database.
function isFollowUp(a) {
  if (toneOf(a.status) !== "completed") return false;
  if (normStatus(a.status).includes("followup")) return true;
  return String(a.followUpType ?? "").trim() !== "";
}

// text shown in the status pill
function statusLabel(a) {
  const tone = toneOf(a.status);
  if (tone === "completed") return isFollowUp(a) ? "Completed (Follow-up)" : "Completed";
  return TONE_LABEL[tone];
}

/* ---------- page ---------- */

export default function Appointments() {
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [doctorId, setDoctorId] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all"); // today | upcoming | past | all
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [busyId, setBusyId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");

  const todayISO = toISODate(new Date());

  /* ----- load ----- */

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    const [apptRes, docRes] = await Promise.allSettled([getAppointments(), getDoctors()]);

    if (apptRes.status === "fulfilled") {
      const raw = Array.isArray(apptRes.value?.data) ? apptRes.value.data : apptRes.value?.data?.items || [];
      setAppointments(raw.map(normalizeAppointment));
    } else {
      setAppointments([]);
      setLoadError(getErrorMessage(apptRes.reason));
    }

    if (docRes.status === "fulfilled") {
      const raw = Array.isArray(docRes.value?.data) ? docRes.value.data : docRes.value?.data?.items || [];
      setDoctors(raw.map(normalizeDoctor));
    } else {
      setDoctors([]); // the filter falls back to the doctors found in the appointments
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* ----- doctor filter options ----- */

  const doctorOptions = useMemo(() => {
    if (doctors.length) {
      return [...doctors].sort((a, b) => a.name.localeCompare(b.name));
    }
    const map = new Map();
    appointments.forEach((a) => {
      if (a.doctorId != null && !map.has(String(a.doctorId))) {
        map.set(String(a.doctorId), { doctorId: a.doctorId, name: a.doctorName || `Doctor ${a.doctorId}`, specialization: "" });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [doctors, appointments]);

  const doctorNameById = useMemo(() => {
    const map = {};
    doctorOptions.forEach((d) => {
      map[String(d.doctorId)] = d.name;
    });
    return map;
  }, [doctorOptions]);

  /* ----- filtering ----- */

  // doctor + search + tab/date (status is applied after, so the stat cards stay meaningful)
  const base = useMemo(() => {
    const q = search.trim().toLowerCase();

    return appointments.filter((a) => {
      if (doctorId && String(a.doctorId) !== String(doctorId)) return false;

      if (q) {
        const haystack = `${a.patientName} ${a.mrn} ${a.doctorName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (dateFilter) return a.date === dateFilter;
      if (tab === "today") return a.date === todayISO;
      if (tab === "upcoming") return a.date >= todayISO;
      if (tab === "past") return a.date < todayISO;
      return true;
    });
  }, [appointments, doctorId, search, tab, dateFilter, todayISO]);

  // "Completed" card counts both Completed and Completed (Follow-up)
  const stats = useMemo(() => {
    const count = { scheduled: 0, visit: 0, completed: 0, cancelled: 0 };
    base.forEach((a) => {
      count[toneOf(a.status)] += 1;
    });
    return { total: base.length, ...count };
  }, [base]);

  const rows = useMemo(() => {
    let list = base;

    if (statusFilter === "completed") {
      // plain completed only (no follow-up)
      list = base.filter((a) => toneOf(a.status) === "completed" && !isFollowUp(a));
    } else if (statusFilter === "followup") {
      list = base.filter((a) => isFollowUp(a));
    } else if (statusFilter !== "all") {
      list = base.filter((a) => toneOf(a.status) === statusFilter);
    }

    const ascending = dateFilter || tab === "today" || tab === "upcoming";

    return [...list].sort((a, b) => {
      const ka = `${a.date} ${a.time}`;
      const kb = `${b.date} ${b.time}`;
      return ascending ? ka.localeCompare(kb) : kb.localeCompare(ka);
    });
  }, [base, statusFilter, tab, dateFilter]);

  useEffect(() => {
    setPage(1);
  }, [doctorId, search, tab, dateFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  /* ----- actions ----- */

  const toast = (title) =>
    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title,
      showConfirmButton: false,
      timer: 2400,
      timerProgressBar: true,
    });

  const fail = (title, err) =>
    Swal.fire({
      icon: "error",
      title,
      text: getErrorMessage(err),
      confirmButtonColor: "var(--color-primary)",
    });

  const summaryHtml = (a) =>
    `<div style="text-align:left;line-height:1.7">` +
    `<b>Patient:</b> ${esc(a.patientName || "—")}<br/>` +
    (a.mrn ? `<b>Code:</b> ${esc(a.mrn)}<br/>` : "") +
    `<b>Doctor:</b> ${esc(a.doctorName || doctorNameById[String(a.doctorId)] || "—")}<br/>` +
    `<b>When:</b> ${esc(formatDateLabel(a.date))}, ${esc(formatTimeLabel(a.time))}` +
    `</div>`;

  const onCancel = async (a) => {
    const result = await Swal.fire({
      icon: "warning",
      title: "Cancel this appointment?",
      html: summaryHtml(a),
      showCancelButton: true,
      confirmButtonText: "Yes, cancel it",
      cancelButtonText: "Keep it",
      confirmButtonColor: "#dc2626",
    });
    if (!result.isConfirmed) return;

    setBusyId(a.appointmentId);
    try {
      await cancelAppointment(a.appointmentId);
      await load();
      toast("Appointment cancelled");
    } catch (err) {
      fail("Couldn't cancel appointment", err);
    } finally {
      setBusyId(null);
    }
  };

  const onCreateVisit = async (a) => {
    const notToday = a.date !== todayISO;

    const result = await Swal.fire({
      icon: "question",
      title: "Create visit?",
      html:
        summaryHtml(a) +
        (notToday
          ? `<div style="margin-top:10px;color:#b45309;text-align:left">This appointment is not today.</div>`
          : ""),
      showCancelButton: true,
      confirmButtonText: "Create visit",
      confirmButtonColor: "var(--color-primary)",
    });
    if (!result.isConfirmed) return;

    setBusyId(a.appointmentId);
    try {
      const res = await createVisit(a.appointmentId);
      const visitId = res?.data?.visitId ?? res?.data?.VisitId;
      await load();
      toast(`Visit created for ${a.patientName || "the patient"}`);
      if (visitId) navigate("/visit-report", { state: { visitId } });
    } catch (err) {
      fail("Couldn't create visit", err);
    } finally {
      setBusyId(null);
    }
  };

  // Used by both "Open visit" (visit created) and "View visit" (completed)
  const onOpenVisit = async (a) => {
    setBusyId(a.appointmentId);
    try {
      const res = await getVisitByAppointment(a.appointmentId);
      const visitId = res?.data?.visitId ?? res?.data?.VisitId;
      if (visitId) navigate("/visit-report", { state: { visitId } });
    } catch (err) {
      fail("Couldn't open visit", err);
    } finally {
      setBusyId(null);
    }
  };

  const saveEdit = async ({ date, time, reason }) => {
    setSaving(true);
    setEditError("");
    try {
      await rescheduleAppointment(editing.appointmentId, {
        appointmentDate: `${date}T${time}:00`,
        reason: reason.trim() || null,
      });
      setEditing(null);
      await load();
      toast("Appointment updated");
    } catch (err) {
      setEditError(getErrorMessage(err)); // shown inside the popup
    } finally {
      setSaving(false);
    }
  };

  const clearFilters = () => {
    setDoctorId("");
    setSearch("");
    setTab("all");
    setDateFilter("");
    setStatusFilter("all");
  };

  const hasFilters = doctorId || search || tab !== "all" || dateFilter || statusFilter !== "all";

  /* ----- render ----- */

  return (
    <div className="hh-shell">
      <div className="hh-shell-main">
        <PageTopHeader notificationCount={loadError ? 1 : 0} />

        <div className="hh-shell-body">
          <div className="hh-schedule-content">
            {/* HEADER */}
            <div className="app-header">
              <div>
                <h1>Appointments</h1>
                <p>View, filter and manage all patient appointments.</p>
              </div>
              <div className="ads-header-actions">
                <Link to="/doctor-schedule" className="btn btn-primary">
                  ➕ New Appointment
                </Link>
              </div>
            </div>

            {loadError && <div className="ads-demo-banner">Couldn't load appointments: {loadError}</div>}

            {/* STATS */}
            <div className="app-stats">
              <StatCard icon="📅" label="Total Appointments" tone="accent" value={stats.total} sub="In this view" />
              <StatCard icon="🕐" label="Scheduled" tone="primary" value={stats.scheduled} sub="Waiting for the visit" />
              <StatCard icon="🩺" label="Visit Created" tone="purple" value={stats.visit} sub="Patient checked in" />
              <StatCard icon="✅" label="Completed" tone="success" value={stats.completed} sub="Finished" />
              <StatCard icon="🚫" label="Cancelled" tone="warning" value={stats.cancelled} sub="Not attended" />
            </div>

            {/* FILTERS */}
            <div className="apt-toolbar">
              <input
                className="apt-search"
                type="search"
                placeholder="Search patient name or code…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} aria-label="Filter by doctor">
                <option value="">All doctors</option>
                {doctorOptions.map((d) => (
                  <option key={d.doctorId} value={d.doctorId}>
                    {d.name}
                    {d.specialization ? ` — ${d.specialization}` : ""}
                  </option>
                ))}
              </select>

              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
                <option value="all">All statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="visit">Visit created</option>
                <option value="completed">Completed</option>
                <option value="followup">Completed (Follow-up)</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
              />

              {hasFilters && (
                <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                  Clear
                </button>
              )}
            </div>

            <div className="apt-tabs" role="tablist" style={{ marginBottom: 14 }}>
              {[
                ["all", "All"],
                ["today", "Today"],
                ["upcoming", "Upcoming"],
                ["past", "Past"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key && !dateFilter}
                  className={`apt-tab ${tab === key && !dateFilter ? "active" : ""}`}
                  onClick={() => {
                    setTab(key);
                    setDateFilter("");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* TABLE */}
            <div className="apt-card">
              <div className="apt-table-wrap">
                <table className="apt-table">
                  <thead>
                    <tr>
                      <th>Date &amp; time</th>
                      <th>Patient</th>
                      <th>Doctor</th>
                      <th>Reason</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && (
                      <tr>
                        <td colSpan={6} className="apt-empty">
                          Loading appointments…
                        </td>
                      </tr>
                    )}

                    {!loading && pageRows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="apt-empty">
                          No appointments found{hasFilters ? " for these filters" : ""}.
                        </td>
                      </tr>
                    )}

                    {!loading &&
                      pageRows.map((a) => {
                        const tone = toneOf(a.status);
                        const followUp = isFollowUp(a);
                        const canAct = tone === "scheduled";
                        const busy = busyId === a.appointmentId;
                        const name = a.patientName || "—";
                        const doctorName = a.doctorName || doctorNameById[String(a.doctorId)] || "—";

                        return (
                          <tr key={a.appointmentId}>
                            <td>
                              <div style={{ fontWeight: 600 }}>{formatDateLabel(a.date)}</div>
                              <div className="apt-sub">{formatTimeLabel(a.time)}</div>
                            </td>

                            <td>
                              <div className="apt-patient">
                                <span className="ads-avatar">{(name[0] || "?").toUpperCase()}</span>
                                <div>
                                  <div style={{ fontWeight: 600 }}>{name}</div>
                                  <div className="apt-sub">{a.mrn ? `Code: ${a.mrn}` : "No code"}</div>
                                </div>
                              </div>
                            </td>

                            <td>{doctorName}</td>
                            <td className="apt-reason">{a.reason || "—"}</td>

                            <td>
                              <span
                                className={`apt-pill apt-pill-${tone}${followUp ? " apt-pill-followup" : ""}`}
                                style={followUp ? FOLLOWUP_PILL_STYLE : undefined}
                                title={followUp && a.followUpType ? `Follow-up: ${a.followUpType}` : undefined}
                              >
                                {statusLabel(a)}
                              </span>
                            </td>

                            <td>
                              <div className="apt-actions">
                                <button
                                  type="button"
                                  className="apt-btn"
                                  disabled={!canAct || busy}
                                  title={canAct ? "Edit appointment" : "Only scheduled appointments can be edited"}
                                  onClick={() => {
                                    setEditError("");
                                    setEditing(a);
                                  }}
                                >
                                  ✏️ Edit
                                </button>

                                {tone === "visit" || tone === "completed" ? (
                                  <button
                                    type="button"
                                    className="apt-btn apt-btn-visit"
                                    disabled={busy}
                                    title="Open the patient report"
                                    onClick={() => onOpenVisit(a)}
                                  >
                                    {tone === "completed" ? "👁 View visit" : "📋 Open visit"}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="apt-btn apt-btn-visit"
                                    disabled={!canAct || busy}
                                    title={canAct ? "Create a visit for this appointment" : "A visit can't be created"}
                                    onClick={() => onCreateVisit(a)}
                                  >
                                    🩺 Create visit
                                  </button>
                                )}

                                <button
                                  type="button"
                                  className="apt-btn apt-btn-danger"
                                  disabled={!canAct || busy}
                                  title={canAct ? "Cancel appointment" : "Only scheduled appointments can be cancelled"}
                                  onClick={() => onCancel(a)}
                                >
                                  ✕ Cancel
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              {/* PAGER */}
              {!loading && rows.length > 0 && (
                <div className="apt-pager">
                  <span>
                    Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, rows.length)} of{" "}
                    {rows.length}
                  </span>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={currentPage <= 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      ‹ Prev
                    </button>
                    <span>
                      Page {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      Next ›
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {editing && (
        <EditAppointmentModal
          appointment={editing}
          doctorName={editing.doctorName || doctorNameById[String(editing.doctorId)] || "—"}
          todayISO={todayISO}
          saving={saving}
          error={editError}
          onClose={() => setEditing(null)}
          onSubmit={saveEdit}
        />
      )}
    </div>
  );
}

/* ---------- edit popup ---------- */

function EditAppointmentModal({ appointment, doctorName, todayISO, saving, error, onClose, onSubmit }) {
  const [date, setDate] = useState(appointment.date);
  const [time, setTime] = useState(appointment.time || "");
  const [reason, setReason] = useState(appointment.reason || "");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  const submit = (e) => {
    e.preventDefault();
    if (!date || !time || saving) return;
    onSubmit({ date, time, reason });
  };

  return (
    <div className="app-modal-overlay" onClick={() => !saving && onClose()}>
      <div
        className="app-modal"
        style={{ width: "min(560px, 94vw)", maxWidth: "94vw" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-appt-title"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={submit}>
          <div className="app-modal-header">
            <h2 id="edit-appt-title">Edit Appointment</h2>
            <button type="button" className="btn-icon" onClick={onClose} disabled={saving} aria-label="Close">
              ✕
            </button>
          </div>

          <div className="app-modal-body">
            <div className="apt-edit-summary">
              <div>
                <strong>{appointment.patientName || "—"}</strong>
                {appointment.mrn ? ` · Code ${appointment.mrn}` : ""}
              </div>
              <div>{doctorName}</div>
            </div>

            <div className="app-form-grid" style={{ marginBottom: 14 }}>
              <div className="field">
                <label htmlFor="edit-date">Date</label>
                <input
                  id="edit-date"
                  type="date"
                  min={todayISO}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="edit-time">Time</label>
                <input
                  id="edit-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="edit-reason">Reason for visit</label>
              <input
                id="edit-reason"
                type="text"
                maxLength={200}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Follow-up, fever, check-up"
              />
            </div>

            {error && (
              <div className="error-text" style={{ marginTop: 12 }}>
                {error}
              </div>
            )}
          </div>

          <div className="app-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Close
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || !date || !time}>
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- small pieces ---------- */

function StatCard({ icon, label, value, sub, tone }) {
  return (
    <div className={`app-stat-card hh-stat-card hh-stat-${tone}`}>
      <div className="hh-stat-icon">{icon}</div>
      <div className="app-stat-label">{label}</div>
      <div className="app-stat-value">{value}</div>
      <div className="hh-stat-sub">{sub}</div>
    </div>
  );
}

function PageTopHeader({ notificationCount = 0 }) {
  const { user } = useAuth() || {};
  const name = user?.name || "";
  const role = user?.role || "";
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  return (
    <header className="hh-topheader">
      <div className="hh-topheader-search">
        <input placeholder="Search patients, doctors, MRN…" />
      </div>
      <div className="hh-topheader-right">
        <button className="hh-topheader-bell" aria-label="Notifications">
          🔔
          {notificationCount > 0 && <span className="hh-topheader-badge">{notificationCount}</span>}
        </button>
        <button className="hh-topheader-profile">
          <span className="hh-topheader-avatar hh-topheader-avatar-initials">{initials}</span>
          <div className="hh-topheader-profile-text">
            <div className="hh-topheader-name">{name}</div>
            <div className="hh-topheader-role">{role}</div>
          </div>
        </button>
      </div>
    </header>
  );
}