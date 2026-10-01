import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Swal from "sweetalert2";

import TopHeader from "../../components/layout/TopHeader";
import UpdateAvailabilityPanel from "./UpdateAvailabilityPanel";

import {
  createDoctorSchedule,
  updateDoctorSchedule,
  deleteDoctorSchedule,
  getDoctorSchedule,
} from "../../api/doctorscheduleApi";
import { getAppointments } from "../../api/appointmentApi";

import "../../styles.css";

/*
|--------------------------------------------------------------------------
| Get Doctor From Local Storage
|--------------------------------------------------------------------------
*/

function getStoredDoctor() {
  try {
    const storedDoctor = localStorage.getItem("doctor");
    if (!storedDoctor) return null;
    return JSON.parse(storedDoctor);
  } catch (error) {
    console.error("Failed to read doctor from localStorage:", error);
    return null;
  }
}

/*
|--------------------------------------------------------------------------
| Normalize Doctor (profile details only — no default working hours)
|--------------------------------------------------------------------------
*/

function normalizeDoctor(doctor) {
  if (!doctor) return null;

  return {
    ...doctor,
    doctorId: doctor.doctorId ?? doctor.DoctorId ?? doctor.id ?? doctor.Id ?? null,
    firstName: doctor.firstName ?? doctor.FirstName ?? "",
    lastName: doctor.lastName ?? doctor.LastName ?? "",
    specialization: doctor.specialization ?? doctor.Specialization ?? "",
    qualification: doctor.qualification ?? doctor.Qualification ?? "",
    yearsOfExperience:
      doctor.yearsOfExperience ??
      doctor.YearsOfExperience ??
      doctor.experience ??
      doctor.Experience ??
      "",
    mobileNumber:
      doctor.mobileNumber ??
      doctor.MobileNumber ??
      doctor.phoneNumber ??
      doctor.PhoneNumber ??
      doctor.phone ??
      doctor.Phone ??
      "",
    photoUrl: doctor.photoUrl ?? doctor.PhotoUrl ?? "",
  };
}

/*
|--------------------------------------------------------------------------
| Shift Configuration
|--------------------------------------------------------------------------
*/

const SHIFTS = [
  { label: "Morning", start: "09:00", end: "12:00" },
  { label: "Midday", start: "12:00", end: "13:00" },
  { label: "Afternoon", start: "13:00", end: "17:00" },
  { label: "Evening", start: "17:00", end: "24:00" },
];

const SLOT_MINUTES = 30;

const STATUS_LABELS = {
  Available: "Available",
  Booked: "Booked",
  OnLeave: "On Leave",
  NotAvailable: "Not Available",
};

/*
|--------------------------------------------------------------------------
| Helper Functions
|--------------------------------------------------------------------------
*/

function pad(n) {
  return String(n).padStart(2, "0");
}

function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

// Monday-first week
function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

// Supports "10:00" and "10:00:00"
function timeToMinutes(time) {
  if (!time) return 0;
  const parts = String(time).split(":");
  return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
}

function minutesToTime(mins) {
  return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
}

function formatSlotLabel(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h >= 12 ? "PM" : "AM";
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}:${pad(m)} ${period}`;
}

function formatDayLabel(date) {
  return date.toLocaleDateString(undefined, { weekday: "short" });
}

function extractDatePart(dateTimeStr) {
  if (!dateTimeStr) return "";
  return String(dateTimeStr).split("T")[0];
}

/*
|--------------------------------------------------------------------------
| Normalize an appointment coming from the API
|--------------------------------------------------------------------------
*/

function normalizeAppointment(a) {
  return {
    appointmentId: a.appointmentId ?? a.AppointmentId ?? a.id ?? a.Id,
    doctorId: a.doctorId ?? a.DoctorId,
    date: extractDatePart(
      a.date ?? a.Date ?? a.appointmentDate ?? a.AppointmentDate
    ),
    time: String(
      a.time ?? a.Time ?? a.appointmentTime ?? a.AppointmentTime ?? ""
    ),
    status: a.status ?? a.Status ?? "",
  };
}

/*
|--------------------------------------------------------------------------
| Check Whether Schedule Block Applies To Date
|--------------------------------------------------------------------------
*/

function isScheduleBlockOnDate(block, iso, expectedStatus) {
  const dateFrom = extractDatePart(block.dateFrom ?? block.DateFrom);
  const dateTo = extractDatePart(block.dateTo ?? block.DateTo) || dateFrom;
  const repeatWeekly = block.repeatWeekly ?? block.RepeatWeekly ?? false;
  const status = block.status ?? block.Status;

  if (status !== expectedStatus) return false;
  if (!dateFrom) return false;

  // Weekly schedule
  if (repeatWeekly) {
    const scheduleDay = new Date(`${dateFrom}T00:00:00`).getDay();
    const currentDay = new Date(`${iso}T00:00:00`).getDay();
    return scheduleDay === currentDay && iso >= dateFrom;
  }

  // One-time / date range schedule
  return iso >= dateFrom && iso <= dateTo;
}

function blockCoversSlot(block, mins) {
  const fromMin = timeToMinutes(block.timeFrom ?? block.TimeFrom);
  const toMin = timeToMinutes(block.timeTo ?? block.TimeTo);
  // Inclusive end: "10:00 AM - 1:30 PM" highlights the 1:30 PM cell too.
  return mins >= fromMin && mins <= toMin;
}

/*
|--------------------------------------------------------------------------
| Build Week Schedule — REAL DATA ONLY
|--------------------------------------------------------------------------
|
| Priority for each 30-minute cell:
|
|   1. OnLeave       -> a DoctorSchedule block with status "OnLeave" covers it
|   2. Booked        -> a real (non-cancelled) appointment starts in it
|   3. Available     -> a DoctorSchedule block with status "Active" covers it
|   4. NotAvailable  -> nothing above applies
|
| No demo bookings and no default working hours are used.
|
*/

function buildWeekSchedule(weekStart, scheduleBlocks, appointments) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const schedule = {};

  // "YYYY-MM-DD|slotStartMinutes" for every real booking
  const bookedKeys = new Set();
  appointments.forEach((a) => {
    if (!a.date || !a.time) return;
    if (String(a.status).toLowerCase() === "cancelled") return;
    const mins = timeToMinutes(a.time);
    const slotStart = Math.floor(mins / SLOT_MINUTES) * SLOT_MINUTES;
    bookedKeys.add(`${a.date}|${slotStart}`);
  });

  days.forEach((date) => {
    const iso = toISODate(date);
    schedule[iso] = {};

    SHIFTS.forEach((shift) => {
      for (
        let mins = timeToMinutes(shift.start);
        mins < timeToMinutes(shift.end);
        mins += SLOT_MINUTES
      ) {
        const time = minutesToTime(mins);

        // 1. On leave overrides everything
        const onLeave = scheduleBlocks.some(
          (block) =>
            isScheduleBlockOnDate(block, iso, "OnLeave") &&
            blockCoversSlot(block, mins)
        );
        if (onLeave) {
          schedule[iso][time] = "OnLeave";
          continue;
        }

        // 2. Real appointment
        if (bookedKeys.has(`${iso}|${mins}`)) {
          schedule[iso][time] = "Booked";
          continue;
        }

        // 3. Backend says Active -> Available
        const active = scheduleBlocks.some(
          (block) =>
            isScheduleBlockOnDate(block, iso, "Active") &&
            blockCoversSlot(block, mins)
        );
        if (active) {
          schedule[iso][time] = "Available";
          continue;
        }

        // 4. Otherwise
        schedule[iso][time] = "NotAvailable";
      }
    });
  });

  return { days, schedule };
}

/*
|--------------------------------------------------------------------------
| Main Component
|--------------------------------------------------------------------------
*/

export default function DoctorSchedulePage() {
  /*
  | Which doctor?
  | - Opened from the admin page: doctor arrives in router state.
  | - Opened by a logged-in doctor: falls back to localStorage.
  */

  const location = useLocation();
  const passedDoctor = location.state?.doctor || null;

  const [doctor] = useState(() =>
    normalizeDoctor(passedDoctor || getStoredDoctor())
  );

  const viewingSelectedDoctor = Boolean(passedDoctor);

  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selectedDayISO, setSelectedDayISO] = useState(() =>
    toISODate(new Date())
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scheduleBlocks, setScheduleBlocks] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  const doctorId = doctor?.doctorId || localStorage.getItem("doctorId");

  /*
  |--------------------------------------------------------------------------
  | Fetch Schedule Blocks
  |--------------------------------------------------------------------------
  */

  const fetchSchedule = useCallback(async () => {
    if (!doctorId) {
      console.error("Doctor ID not found");
      return;
    }

    const dateFromISO = toISODate(weekStart);
    const dateToISO = toISODate(addDays(weekStart, 6));

    setLoadingSchedule(true);

    try {
      const res = await getDoctorSchedule(doctorId, dateFromISO, dateToISO);

      let data = [];
      if (Array.isArray(res?.data)) data = res.data;
      else if (Array.isArray(res?.data?.data)) data = res.data.data;
      else if (Array.isArray(res?.data?.result)) data = res.data.result;
      else if (Array.isArray(res?.data?.items)) data = res.data.items;
      else if (res?.data && typeof res.data === "object" && res.data.scheduleId) {
        data = [res.data];
      }

      setScheduleBlocks(data);
    } catch (err) {
      console.error("Failed to fetch doctor schedule:", err);
      setScheduleBlocks([]);
    } finally {
      setLoadingSchedule(false);
    }
  }, [doctorId, weekStart]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  /*
  |--------------------------------------------------------------------------
  | Fetch Real Appointments For This Doctor
  |--------------------------------------------------------------------------
  */

  const fetchAppointments = useCallback(async () => {
    if (!doctorId) return;

    try {
      const res = await getAppointments();
      const raw = Array.isArray(res?.data) ? res.data : res?.data?.items || [];

      setAppointments(
        raw
          .map(normalizeAppointment)
          .filter((a) => String(a.doctorId) === String(doctorId))
      );
    } catch (err) {
      console.error("Failed to fetch appointments:", err);
      setAppointments([]);
    }
  }, [doctorId]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  /*
  |--------------------------------------------------------------------------
  | Build Schedule
  |--------------------------------------------------------------------------
  */

  const { days, schedule } = useMemo(
    () => buildWeekSchedule(weekStart, scheduleBlocks, appointments),
    [weekStart, scheduleBlocks, appointments]
  );

  /*
  |--------------------------------------------------------------------------
  | Statistics — all derived from real data
  |--------------------------------------------------------------------------
  */

  const stats = useMemo(() => {
    let booked = 0;
    let available = 0;
    const onLeaveDays = new Set();

    Object.entries(schedule).forEach(([iso, slots]) => {
      Object.values(slots).forEach((status) => {
        if (status === "Booked") booked++;
        if (status === "Available") available++;
        if (status === "OnLeave") onLeaveDays.add(iso);
      });
    });

    const total = booked + available;

    const weekStartISO = toISODate(weekStart);
    const weekEndISO = toISODate(addDays(weekStart, 6));
    const prevStartISO = toISODate(addDays(weekStart, -7));
    const prevEndISO = toISODate(addDays(weekStart, -1));

    const live = appointments.filter(
      (a) => String(a.status).toLowerCase() !== "cancelled"
    );
    const thisWeekCount = live.filter(
      (a) => a.date >= weekStartISO && a.date <= weekEndISO
    ).length;
    const lastWeekCount = live.filter(
      (a) => a.date >= prevStartISO && a.date <= prevEndISO
    ).length;

    const pctChange =
      lastWeekCount > 0
        ? Math.round(((thisWeekCount - lastWeekCount) / lastWeekCount) * 100)
        : null;

    return {
      totalAppointments: thisWeekCount,
      pctChange,
      bookedSlots: booked,
      bookedPct: total ? Math.round((booked / total) * 100) : 0,
      availableSlots: available,
      availablePct: total ? Math.round((available / total) * 100) : 0,
      onLeaveCount: onLeaveDays.size,
    };
  }, [schedule, appointments, weekStart]);

  /*
  |--------------------------------------------------------------------------
  | Get Booked Count (used by the availability panel)
  |--------------------------------------------------------------------------
  */

  const getBookedCount = (dateFromISO, dateToISO, timeFrom, timeTo) => {
    let count = 0;
    const from = new Date(`${dateFromISO}T00:00:00`);
    const to = new Date(`${dateToISO}T00:00:00`);
    const fromMin = timeToMinutes(timeFrom);
    const toMin = timeToMinutes(timeTo);

    for (let d = new Date(from); d <= to; d = addDays(d, 1)) {
      const daySlots = schedule[toISODate(d)];
      if (!daySlots) continue;

      Object.entries(daySlots).forEach(([time, status]) => {
        const mins = timeToMinutes(time);
        if (status === "Booked" && mins >= fromMin && mins < toMin) count++;
      });
    }

    return count;
  };

  /*
  |--------------------------------------------------------------------------
  | Update Availability
  |--------------------------------------------------------------------------
  | - payload.scheduleId set  -> update that exact row
  | - payload.scheduleId null -> create a new row
  |--------------------------------------------------------------------------
  */

  const handleUpdateAvailability = async (payload) => {
    if (!doctorId) {
      Swal.fire({
        icon: "error",
        title: "Doctor ID not found",
        text: "Please login again.",
        confirmButtonColor: "var(--color-primary)",
      });
      return;
    }

    setSaving(true);

    try {
      if (payload.scheduleId) {
        await updateDoctorSchedule(payload.scheduleId, payload);
      } else {
        await createDoctorSchedule(payload);
      }

      // A leave makes any other Active slot on those dates pointless — clear them.
      let clearedCount = 0;

      if (payload.status === "OnLeave") {
        const overlappingActive = scheduleBlocks.filter((block) => {
          const blockId = block.scheduleId ?? block.ScheduleId;
          if (blockId === payload.scheduleId) return false;

          const blockStatus = block.status ?? block.Status;
          if (blockStatus !== "Active") return false;

          const blockFrom = extractDatePart(block.dateFrom ?? block.DateFrom);
          const blockTo =
            extractDatePart(block.dateTo ?? block.DateTo) || blockFrom;

          return blockFrom <= payload.dateTo && payload.dateFrom <= blockTo;
        });

        if (overlappingActive.length > 0) {
          await Promise.all(
            overlappingActive.map((block) =>
              deleteDoctorSchedule(block.scheduleId ?? block.ScheduleId)
            )
          );
          clearedCount = overlappingActive.length;
        }
      }

      await Promise.all([fetchSchedule(), fetchAppointments()]);

      setPanelOpen(false);

      Swal.fire({
        icon: "success",
        title:
          payload.status === "OnLeave"
            ? "Marked as on leave"
            : payload.scheduleId
            ? "Availability updated"
            : "Availability added",
        text:
          (payload.dateFrom === payload.dateTo
            ? `Your schedule was updated for ${payload.dateFrom}.`
            : `Your schedule was updated for ${payload.dateFrom} – ${payload.dateTo}.`) +
          (clearedCount > 0
            ? ` Also cleared ${clearedCount} other availability slot${
                clearedCount !== 1 ? "s" : ""
              } for that day.`
            : ""),
        confirmButtonColor: "var(--color-primary)",
        timer: 2000,
        timerProgressBar: true,
      });
    } catch (err) {
      console.error("Update availability failed:", err);

      Swal.fire({
        icon: "error",
        title: "Couldn't update availability",
        text:
          err?.response?.data?.message || err?.message || "Please try again.",
        confirmButtonColor: "var(--color-primary)",
      });
    } finally {
      setSaving(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | No Doctor (after all hooks)
  |--------------------------------------------------------------------------
  */

  if (!doctor) {
    return (
      <div className="app-empty">
        <h2>Doctor information not found</h2>
        <p>Doctor details are not available in local storage.</p>
        <Link
          to={viewingSelectedDoctor ? "/doctor-schedule" : "/login"}
          className="btn btn-primary"
        >
          {viewingSelectedDoctor ? "Back to Doctor Schedule" : "Login Again"}
        </Link>
      </div>
    );
  }

  const rangeLabel =
    days.length === 7
      ? `${days[0].toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
        })} – ${days[6].toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}`
      : "";

  /*
  |--------------------------------------------------------------------------
  | Render
  |--------------------------------------------------------------------------
  */

  return (
    <div className="hh-shell">
      <div className="hh-shell-main">
        <TopHeader doctor={doctor} notificationCount={0} />

        <div className="hh-shell-body">
          <div className={`hh-schedule-content ${panelOpen ? "with-panel" : ""}`}>
            {/* BACK */}
            <Link
              to={viewingSelectedDoctor ? "/doctor-schedule" : "/dashboard"}
              className="hh-back-link"
            >
              ← Back to Schedule
            </Link>

            {/* HEADER */}
            <div className="app-header" style={{ marginTop: 6 }}>
              <div>
                <h1>My Schedule</h1>
                <p>
                  View and manage your availability, appointments and update
                  your schedule.
                </p>
              </div>
            </div>

            {/* DOCTOR BAR */}
            <div className="hh-doctor-bar">
              <div className="hh-doctor-summary">
                {doctor.photoUrl ? (
                  <img
                    src={doctor.photoUrl}
                    alt={`${doctor.firstName} ${doctor.lastName}`}
                    className="hh-doctor-photo"
                  />
                ) : (
                  <span className="hh-doctor-photo hh-doctor-photo-initials">
                    {doctor.firstName?.[0] || ""}
                    {doctor.lastName?.[0] || ""}
                  </span>
                )}

                <div>
                  <div className="hh-doctor-name">
                    Dr. {doctor.firstName} {doctor.lastName}
                  </div>
                  <div className="hh-doctor-role">{doctor.specialization}</div>

                  <div className="hh-doctor-meta">
                    {doctor.qualification && <span>🎓 {doctor.qualification}</span>}
                    {doctor.yearsOfExperience !== "" && (
                      <span>🕒 {doctor.yearsOfExperience}+ Years Experience</span>
                    )}
                    {doctor.mobileNumber && <span>📞 {doctor.mobileNumber}</span>}
                  </div>
                </div>
              </div>

              <div className="hh-doctor-bar-right">
                {/* WEEK NAVIGATION */}
                <div className="hh-week-nav">
                  <span className="hh-week-nav-icon">🗓️</span>
                  <span className="hh-week-nav-label">
                    {rangeLabel}
                    {loadingSchedule ? " (loading…)" : ""}
                  </span>

                  <button
                    className="btn btn-secondary btn-icon"
                    onClick={() => setWeekStart((w) => addDays(w, -7))}
                    aria-label="Previous week"
                  >
                    ‹
                  </button>

                  <button
                    className="btn btn-secondary btn-icon"
                    onClick={() => setWeekStart((w) => addDays(w, 7))}
                    aria-label="Next week"
                  >
                    ›
                  </button>
                </div>

                <div className="sched-view-toggle">
                  <button className="active">Week</button>
                </div>

                <button
                  className="btn btn-primary"
                  onClick={() => setPanelOpen(true)}
                >
                  🗓️ Update Availability
                </button>
              </div>
            </div>

            {/* STATISTICS */}
            <div className="app-stats">
              <StatCard
                icon="📅"
                label="Total Appointments"
                value={stats.totalAppointments}
                sub={
                  stats.pctChange === null
                    ? "This week"
                    : `${stats.pctChange >= 0 ? "↑" : "↓"} ${Math.abs(
                        stats.pctChange
                      )}% than last week`
                }
                tone="success"
              />

              <StatCard
                icon="✅"
                label="Booked Slots"
                value={stats.bookedSlots}
                sub={`${stats.bookedPct}% of total slots`}
                tone="accent"
              />

              <StatCard
                icon="⏰"
                label="Available Slots"
                value={stats.availableSlots}
                sub={`${stats.availablePct}% of total slots`}
                tone="primary"
              />

              <StatCard
                icon="🧍"
                label="On Leave"
                value={stats.onLeaveCount}
                sub="This week"
                tone="warning"
              />
            </div>

            {/* DAY TABS */}
            <div className="hh-day-tabs">
              {days.map((date) => {
                const iso = toISODate(date);

                return (
                  <button
                    key={iso}
                    className={`hh-day-tab ${iso === selectedDayISO ? "active" : ""}`}
                    onClick={() => setSelectedDayISO(iso)}
                  >
                    <span className="hh-day-tab-name">{formatDayLabel(date)}</span>
                    <span className="hh-day-tab-date">
                      {date.getDate()}{" "}
                      {date.toLocaleDateString(undefined, { month: "short" })}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* WEEK GRID */}
            <div className="hh-week-grid-wrap">
              <div className="hh-week-grid">
                <div className="hh-week-grid-headrow">
                  <div className="hh-week-grid-timecol" />

                  {days.map((date) => {
                    const iso = toISODate(date);

                    return (
                      <div
                        key={iso}
                        className={`hh-week-grid-daycol-head ${
                          iso === selectedDayISO ? "active" : ""
                        }`}
                      >
                        <div>{formatDayLabel(date)}</div>
                        <div className="hh-week-grid-daynum">
                          {date.getDate()}{" "}
                          {date.toLocaleDateString(undefined, { month: "short" })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {SHIFTS.map((shift) => {
                  const slotTimes = [];
                  for (
                    let m = timeToMinutes(shift.start);
                    m < timeToMinutes(shift.end);
                    m += SLOT_MINUTES
                  ) {
                    slotTimes.push(m);
                  }

                  return (
                    <div className="hh-week-shift" key={shift.label}>
                      <div className="hh-week-shift-label">
                        {shift.label} ({formatSlotLabel(timeToMinutes(shift.start))}{" "}
                        – {formatSlotLabel(timeToMinutes(shift.end))})
                      </div>

                      {slotTimes.map((mins) => (
                        <div className="hh-week-grid-row" key={mins}>
                          <div className="hh-week-grid-timecol">
                            {formatSlotLabel(mins)}
                          </div>

                          {days.map((date) => {
                            const iso = toISODate(date);
                            const status =
                              schedule[iso]?.[minutesToTime(mins)] || "NotAvailable";

                            return (
                              <div
                                key={iso}
                                className={`hh-week-grid-daycol ${
                                  iso === selectedDayISO ? "active" : ""
                                }`}
                              >
                                <span className={`hh-status-pill hh-status-${status}`}>
                                  {STATUS_LABELS[status]}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* LEGEND */}
            <div className="hh-legend-bar">
              <div className="hh-legend-items">
                <LegendDot status="Available" /> Available
                <LegendDot status="Booked" /> Booked
                <LegendDot status="OnLeave" /> On Leave
                <LegendDot status="NotAvailable" /> Not Available
              </div>

              <button className="btn btn-secondary">👁 View Appointment Details</button>
            </div>
          </div>

          {/* UPDATE AVAILABILITY PANEL */}
          <UpdateAvailabilityPanel
            open={panelOpen}
            doctor={doctor}
            saving={saving}
            onClose={() => setPanelOpen(false)}
            onSubmit={handleUpdateAvailability}
            getBookedCount={getBookedCount}
            scheduleBlocks={scheduleBlocks}
          />
        </div>
      </div>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Stat Card
|--------------------------------------------------------------------------
*/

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

/*
|--------------------------------------------------------------------------
| Legend Dot
|--------------------------------------------------------------------------
*/

function LegendDot({ status }) {
  return <span className={`hh-legend-dot hh-status-${status}`} />;
}