import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Swal from "sweetalert2";

import TopHeader from "../../components/layout/TopHeader";
import UpdateAvailabilityPanel from "./UpdateAvailabilityPanel";
import BookAppointmentModal from "../Appointments/BookAppointments";

import {
  getDoctorChanges,
  getDoctorConfiguration,
  updateDoctorScheduleForDate,
  createDoctorBlock,
  cancelDoctorChange,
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
| Slot configuration
|--------------------------------------------------------------------------
| No fixed shifts: the rows come from each doctor's saved start time,
| end time, slot length and break.
|--------------------------------------------------------------------------
*/

const SLOT_MINUTES = 30;

// Height of one grid row in px. A leave or break is drawn as ONE block that is
// stretched over every row it covers, so this must match the real row height.
const ROW_HEIGHT = 62;

const STATUS_LABELS = {
  Available: "Available",
  Booked: "Booked",
  OnLeave: "On Leave",
  NotAvailable: "Not Available",
  Break: "Break",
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

// "10:00" or "10:00:00" -> "10:00:00" (the API reads times as hh:mm:ss)
function toApiTime(time) {
  return time ? `${String(time).slice(0, 5)}:00` : null;
}

function formatSlotLabel(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h >= 12 ? "PM" : "AM";
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}:${pad(m)} ${period}`;
}

// "10:00 AM – 10:15 AM" -> "10:00 – 10:15 AM" when both are in the same half of the day
function formatRangeLabel(start, end) {
  const a = formatSlotLabel(start);
  const b = formatSlotLabel(end % (24 * 60));
  const samePeriod = a.slice(-2) === b.slice(-2);
  return `${samePeriod ? a.slice(0, -3) : a} – ${b}`;
}

function formatDayLabel(date) {
  return date.toLocaleDateString(undefined, { weekday: "short" });
}

function extractDatePart(dateTimeStr) {
  if (!dateTimeStr) return "";
  return String(dateTimeStr).split("T")[0];
}

// Readable message from an API error (our { message }, ASP.NET validation errors, or axios)
function apiErrorMessage(err) {
  const d = err?.response?.data;
  return (
    d?.message ||
    (d?.errors && Object.values(d.errors).flat()[0]) ||
    d?.title ||
    err?.message ||
    "Please try again."
  );
}

/*
|--------------------------------------------------------------------------
| Normalize an appointment coming from the API
|--------------------------------------------------------------------------
| patientName + patientCode (MRN) feed the hover card on Booked slots.
|--------------------------------------------------------------------------
*/

function normalizeAppointment(a) {
  const first = a.patientFirstName ?? a.PatientFirstName ?? "";
  const last = a.patientLastName ?? a.PatientLastName ?? "";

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
    patientName:
      a.patientName ??
      a.PatientName ??
      `${first} ${last}`.trim(),
    patientCode:
      a.mrn ?? a.MRN ?? a.patientCode ?? a.PatientCode ?? "",
  };
}

/*
|--------------------------------------------------------------------------
| Normalize a manual change (GET .../changes)
|--------------------------------------------------------------------------
| EntryType: Leave | LateArrival | Meeting | Training   -> blocked time
|            ExtraHours | ExtraDay                      -> extra working time
| No start/end time on a block means the whole day.
*/

const BLOCK_TYPES = ["Leave", "LateArrival", "Meeting", "Training"];
const EXTRA_TYPES = ["ExtraHours", "ExtraDay"];

function normalizeChange(c) {
  const start = c.startTime ?? c.StartTime;
  const end = c.endTime ?? c.EndTime;
  const dateFrom = extractDatePart(c.dateFrom ?? c.DateFrom);

  return {
    scheduleId: c.scheduleId ?? c.ScheduleId,
    dateFrom,
    dateTo: extractDatePart(c.dateTo ?? c.DateTo) || dateFrom,
    entryType: c.entryType ?? c.EntryType ?? "",
    fromMin: start ? timeToMinutes(start) : null,
    toMin: end ? timeToMinutes(end) : null,
    slotMinutes: Number(c.slotMinutes ?? c.SlotMinutes) || 0,
    status: c.status ?? c.Status ?? "Active",
    reason: c.reason ?? c.Reason ?? "",
  };
}

/*
|--------------------------------------------------------------------------
| Weekly configuration (GET .../configuration)
|--------------------------------------------------------------------------
| One row per weekday: dayOfWeek 1 = Mon ... 7 = Sun, start/end time and an
| optional break. A slot is Available when it falls inside start–end and
| outside the break.
*/

const CFG_DAY = {
  Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7,
  Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 7,
};

function normalizeConfigRow(r) {
  const rawDay = r.dayOfWeek ?? r.DayOfWeek;
  const start = r.startTime ?? r.StartTime;
  const end = r.endTime ?? r.EndTime;
  const breakStart = r.breakStartTime ?? r.BreakStartTime;
  const breakEnd = r.breakEndTime ?? r.BreakEndTime;

  return {
    dayNum: Number(rawDay) || CFG_DAY[rawDay] || 0,
    fromMin: start ? timeToMinutes(start) : null,
    toMin: end ? timeToMinutes(end) : null,
    breakFromMin: breakStart ? timeToMinutes(breakStart) : null,
    breakToMin: breakEnd ? timeToMinutes(breakEnd) : null,
    slotMinutes: Number(r.slotMinutes ?? r.SlotMinutes) || SLOT_MINUTES,
    allowBooking: r.allowBooking ?? r.AllowBooking ?? true,
  };
}

/*
|--------------------------------------------------------------------------
| Build Week Schedule — REAL DATA ONLY
|--------------------------------------------------------------------------
| For every day we build a list of entries:
|   slot  { start, end, status, appointments }   status = Booked | Available
|   break { start, end }           the exact break time from the configuration
|   leave { start, end }           blocked time (leave, late arrival, ...)
|
| Slots run from the doctor's start time to the end time in steps of the
| configured slot length. A slot that overlaps the break or a leave is not
| created; the break and the leave are shown with their exact times instead,
| and they fill every grid row they cover (see cellAt below).
|
| A Booked slot carries the appointments inside it, so the grid can show the
| patient name and patient code when the user hovers over it.
|
| Rows of the grid = every distinct start time across the 7 days.
|--------------------------------------------------------------------------
*/

function buildDayEntries(date, iso, changes, appointments, configRows) {
  const dayNum = date.getDay() === 0 ? 7 : date.getDay();

  // Time ranges that make the doctor available on this day
  const ranges = [];
  const cfg = configRows.find(
    (c) => c.dayNum === dayNum && c.allowBooking && c.fromMin !== null && c.toMin !== null
  );

  if (cfg) {
    ranges.push({
      from: cfg.fromMin,
      to: cfg.toMin,
      slot: cfg.slotMinutes || SLOT_MINUTES,
      breakFrom: cfg.breakFromMin,
      breakTo: cfg.breakToMin,
    });
  }

  const onDate = (c) => c.status === "Active" && c.dateFrom <= iso && iso <= c.dateTo;

  // extra hours / extra day saved from the Update Schedule popup
  changes
    .filter((c) => onDate(c) && EXTRA_TYPES.includes(c.entryType) && c.fromMin !== null && c.toMin !== null)
    .forEach((c) => {
      ranges.push({
        from: c.fromMin,
        to: c.toMin,
        slot: c.slotMinutes || cfg?.slotMinutes || SLOT_MINUTES,
        breakFrom: null,
        breakTo: null,
      });
    });

  if (!ranges.length) return [];

  // Blocked time (leave / late arrival ...). No time = the whole working day.
  const dayFrom = Math.min(...ranges.map((r) => r.from));
  const dayTo = Math.max(...ranges.map((r) => r.to));

  const rawBlocks = changes
    .filter((c) => onDate(c) && BLOCK_TYPES.includes(c.entryType))
    .map((c) => ({
      from: Math.max(c.fromMin ?? dayFrom, dayFrom),
      to: Math.min(c.toMin ?? dayTo, dayTo),
    }))
    .filter((b) => b.to > b.from)
    .sort((a, b) => a.from - b.from);

  // merge overlapping blocks
  const blocked = [];
  rawBlocks.forEach((b) => {
    const last = blocked[blocked.length - 1];
    if (last && b.from <= last.to) last.to = Math.max(last.to, b.to);
    else blocked.push({ ...b });
  });

  const inBlocked = (m, end) => blocked.some((b) => m < b.to && end > b.from);

  // active (not cancelled) appointments of this day
  const dayAppointments = appointments.filter(
    (a) => a.date === iso && a.time && String(a.status).toLowerCase() !== "cancelled"
  );

  const entries = [];

  ranges.forEach((r) => {
    const hasBreak =
      r.breakFrom !== null && r.breakTo !== null && r.breakTo > r.breakFrom;

    for (let m = r.from; m + r.slot <= r.to; m += r.slot) {
      const end = m + r.slot;

      if (hasBreak && m < r.breakTo && end > r.breakFrom) continue; // inside the break
      if (inBlocked(m, end)) continue; // inside blocked time

      const inSlot = dayAppointments.filter((a) => {
        const t = timeToMinutes(a.time);
        return t >= m && t < end;
      });

      entries.push({
        type: "slot",
        start: m,
        end,
        status: inSlot.length ? "Booked" : "Available",
        appointments: inSlot,
      });
    }

    // the break, shown once with its exact time (unless it is already inside blocked time)
    if (hasBreak && !blocked.some((b) => r.breakFrom >= b.from && r.breakTo <= b.to)) {
      entries.push({ type: "break", start: r.breakFrom, end: r.breakTo });
    }
  });

  // blocked time, shown with its exact start and end
  blocked.forEach((b) => entries.push({ type: "leave", start: b.from, end: b.to }));

  return entries.sort((a, b) => a.start - b.start);
}

function buildWeekSchedule(weekStart, scheduleBlocks, appointments, configRows = []) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const schedule = {};
  const rowSet = new Set();

  days.forEach((date) => {
    const iso = toISODate(date);
    schedule[iso] = buildDayEntries(date, iso, scheduleBlocks, appointments, configRows);
    schedule[iso].forEach((e) => rowSet.add(e.start));
  });

  const rows = Array.from(rowSet).sort((a, b) => a - b);

  return { days, schedule, rows };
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
  const [configRows, setConfigRows] = useState([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [bookingSlot, setBookingSlot] = useState(null); // { date, startMin, endMin }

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
      const res = await getDoctorChanges(doctorId, dateFromISO, dateToISO);

      let data = [];
      if (Array.isArray(res?.data)) data = res.data;
      else if (Array.isArray(res?.data?.data)) data = res.data.data;
      else if (Array.isArray(res?.data?.result)) data = res.data.result;
      else if (Array.isArray(res?.data?.items)) data = res.data.items;
      else if (res?.data && typeof res.data === "object" && res.data.scheduleId) {
        data = [res.data];
      }

      setScheduleBlocks(data.map(normalizeChange));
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
  | Fetch the doctor's weekly configuration
  |--------------------------------------------------------------------------
  */

  const fetchConfiguration = useCallback(async () => {
    if (!doctorId) return;

    try {
      const res = await getDoctorConfiguration(doctorId);
      const raw = Array.isArray(res?.data) ? res.data : res?.data?.sessions || [];
      setConfigRows(raw.map(normalizeConfigRow));
    } catch (err) {
      console.error("Failed to fetch doctor configuration:", err);
      setConfigRows([]);
    }
  }, [doctorId]);

  useEffect(() => {
    fetchConfiguration();
  }, [fetchConfiguration]);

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

  const { days, schedule, rows } = useMemo(
    () => buildWeekSchedule(weekStart, scheduleBlocks, appointments, configRows),
    [weekStart, scheduleBlocks, appointments, configRows]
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

    Object.entries(schedule).forEach(([iso, entries]) => {
      entries.forEach((e) => {
        if (e.type === "leave") onLeaveDays.add(iso);
        if (e.type !== "slot") return;
        if (e.status === "Booked") booked++;
        if (e.status === "Available") available++;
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
      const entries = schedule[toISODate(d)];
      if (!entries) continue;

      entries.forEach((e) => {
        if (e.type === "slot" && e.status === "Booked" && e.start >= fromMin && e.start < toMin) {
          count++;
        }
      });
    }

    return count;
  };

  /*
  |--------------------------------------------------------------------------
  | Update Availability  (new API)
  |--------------------------------------------------------------------------
  | The panel sends the same payload as before. It is turned into:
  |   status "OnLeave"  -> POST .../block   (Leave; no times = full day)
  |   anything else     -> POST .../update  (ExtraHours / ExtraDay, one call per date)
  |
  | payload.scheduleId set = an existing manual change is being edited:
  | the old one is cancelled first, then the new version is saved.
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
      const isLeave = payload.status === "OnLeave";
      const dateFrom = payload.dateFrom;
      const dateTo = payload.dateTo || payload.dateFrom;

      // editing = cancel the old manual change, then save the new one
      if (payload.scheduleId) {
        await cancelDoctorChange(payload.scheduleId);
      }

      if (isLeave) {
        const fullDay =
          !payload.timeFrom ||
          !payload.timeTo ||
          (timeToMinutes(payload.timeFrom) === 0 && timeToMinutes(payload.timeTo) >= 23 * 60 + 59);

        await createDoctorBlock(doctorId, {
          dateFrom,
          dateTo,
          blockType: "Leave",
          timeFrom: fullDay ? null : toApiTime(payload.timeFrom),
          timeTo: fullDay ? null : toApiTime(payload.timeTo),
          reason: payload.reason || null,
        });
      } else {
        // extra hours / extra day: the API saves one date at a time
        const dates = [];
        for (
          let d = new Date(`${dateFrom}T00:00:00`);
          toISODate(d) <= dateTo;
          d = addDays(d, 1)
        ) {
          dates.push(toISODate(d));
        }
        if (dates.length > 62) {
          throw new Error("Choose a range of 62 days or less.");
        }

        const slotMinutes =
          Number(payload.slotDurationMinutes ?? payload.slotMinutes) || SLOT_MINUTES;

        for (const iso of dates) {
          const dayNum = new Date(`${iso}T00:00:00`).getDay() || 7;
          const worksThatDay = configRows.some(
            (c) => c.dayNum === dayNum && c.fromMin !== null
          );

          await updateDoctorScheduleForDate(doctorId, {
            scheduleDate: iso,
            entryType: worksThatDay ? "ExtraHours" : "ExtraDay",
            sessions: [
              {
                startTime: toApiTime(payload.timeFrom),
                endTime: toApiTime(payload.timeTo),
                slotMinutes,
                allowBooking: payload.allowBooking ?? true,
              },
            ],
            reason: payload.reason || null,
          });
        }
      }

      // A leave makes any extra hours on those dates pointless: cancel them.
      let clearedCount = 0;

      if (isLeave) {
        const overlappingExtras = scheduleBlocks.filter(
          (b) =>
            b.scheduleId !== payload.scheduleId &&
            b.status === "Active" &&
            EXTRA_TYPES.includes(b.entryType) &&
            b.dateFrom <= dateTo &&
            dateFrom <= b.dateTo
        );

        if (overlappingExtras.length > 0) {
          await Promise.all(overlappingExtras.map((b) => cancelDoctorChange(b.scheduleId)));
          clearedCount = overlappingExtras.length;
        }
      }

      await Promise.all([fetchSchedule(), fetchAppointments(), fetchConfiguration()]);

      setPanelOpen(false);

      Swal.fire({
        icon: "success",
        title: isLeave
          ? "Marked as on leave"
          : payload.scheduleId
          ? "Availability updated"
          : "Availability added",
        text:
          (dateFrom === dateTo
            ? `Your schedule was updated for ${dateFrom}.`
            : `Your schedule was updated for ${dateFrom} – ${dateTo}.`) +
          (clearedCount > 0
            ? ` Also cancelled ${clearedCount} extra availability entr${
                clearedCount !== 1 ? "ies" : "y"
              } for those dates.`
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
        text: apiErrorMessage(err),
        confirmButtonColor: "var(--color-primary)",
      });

      // an edit cancels the old entry first; show the real state again
      fetchSchedule();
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
  | What a grid cell shows.
  | A leave or a break is ONE merged block: it is drawn once, on the first row it
  | covers, stretched over all the rows it spans (5:00, 5:15, 5:30, 5:45 -> 6:00).
  | The rows underneath stay empty because the block sits on top of them.
  | A leave wins over a break when they overlap. Slots show on the row they start.
  */
  const cellAt = (iso, mins) => {
    const list = schedule[iso] || [];
    const covering = (type) =>
      list.find((e) => e.type === type && e.start <= mins && mins < e.end);

    const block = covering("leave") || covering("break");

    if (block) {
      if (block.start !== mins) return {}; // a row inside the block: nothing to draw
      const span = rows.filter((r) => r >= block.start && r < block.end).length || 1;
      return { entry: block, span };
    }

    return { entry: list.find((e) => e.type === "slot" && e.start === mins) };
  };

  // A slot whose start time has already passed cannot be booked.
  const isPastSlot = (iso, startMin) =>
    new Date(`${iso}T${pad(Math.floor(startMin / 60))}:${pad(startMin % 60)}:00`) <= new Date();

  // Click on an Available slot -> booking popup (search patient by phone / MRN, then book).
  const openBooking = (iso, entry) => {
    setBookingSlot({ date: iso, startMin: entry.start, endMin: entry.end });
  };

  // Click on an Available slot: past slots explain why they can't be booked,
  // future slots open the booking popup.
  const onSlotClick = (iso, entry) => {
    if (isPastSlot(iso, entry.start)) {
      Swal.fire({
        icon: "info",
        title: "This time has already passed",
        text: "You can only book a slot from now onward. Pick a later time, day or week.",
        confirmButtonColor: "var(--color-primary)",
      });
      return;
    }
    openBooking(iso, entry);
  };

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
                {rows.length === 0 && (
                  <div className="app-empty" style={{ padding: "2rem 1rem" }}>
                    No working hours are configured for this doctor yet.
                  </div>
                )}

                {rows.map((mins) => {
                  // end of this row = earliest end among the entries that start here
                  const ends = days
                    .map((d) => (schedule[toISODate(d)] || []).find((e) => e.start === mins))
                    .filter(Boolean)
                    .map((e) => e.end);
                  const rowEnd = ends.length ? Math.min(...ends) : mins;

                  // the hover card opens downwards on the first row so it is not cut off
                  const isFirstRow = mins === rows[0];

                  return (
                    <div
                      className="hh-week-grid-row"
                      key={mins}
                      style={{ minHeight: ROW_HEIGHT, overflow: "visible" }}
                    >
                      <div className="hh-week-grid-timecol">
                        {formatRangeLabel(mins, rowEnd)}
                      </div>

                      {days.map((date) => {
                        const iso = toISODate(date);
                        const { entry, span } = cellAt(iso, mins);

                        return (
                          <div
                            key={iso}
                            className={`hh-week-grid-daycol ${
                              iso === selectedDayISO ? "active" : ""
                            }`}
                            style={{ position: "relative", overflow: "visible" }}
                          >
                            {entry && (entry.type === "leave" || entry.type === "break") && (
                              <MergedBlock type={entry.type} entry={entry} span={span} />
                            )}

                            {entry && entry.type === "slot" && (
                              entry.status === "Available" ? (
                                <span
                                  className={`hh-status-pill hh-status-Available hh-slot-clickable ${
                                    isPastSlot(iso, entry.start) ? "hh-slot-past" : ""
                                  }`}
                                  role="button"
                                  tabIndex={0}
                                  title={
                                    isPastSlot(iso, entry.start)
                                      ? "This time has already passed"
                                      : "Book this slot"
                                  }
                                  onClick={() => onSlotClick(iso, entry)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      onSlotClick(iso, entry);
                                    }
                                  }}
                                >
                                  {STATUS_LABELS[entry.status]}
                                </span>
                              ) : (
                                <BookedSlot entry={entry} below={isFirstRow} />
                              )
                            )}
                          </div>
                        );
                      })}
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
                <LegendDot status="Break" /> Break
                <LegendDot status="OnLeave" /> On Leave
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

          {/* BOOK APPOINTMENT POPUP */}
          {bookingSlot && (
            <BookAppointmentModal
              doctor={doctor}
              slot={bookingSlot}
              onClose={() => setBookingSlot(null)}
              onBooked={fetchAppointments}
            />
          )}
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

/*
|--------------------------------------------------------------------------
| Booked slot with hover card (patient name + patient code)
|--------------------------------------------------------------------------
| Shows on mouse hover and on keyboard focus.
|--------------------------------------------------------------------------
*/

function BookedSlot({ entry, below = false }) {
  const list = entry.appointments || [];

  return (
    <span className="hh-booked-wrap" tabIndex={0}>
      <span className="hh-status-pill hh-status-Booked">{STATUS_LABELS.Booked}</span>

      <span className={`hh-booked-tip ${below ? "hh-booked-tip-below" : ""}`} role="tooltip">
        {list.length === 0 ? (
          <span>Patient details not available</span>
        ) : (
          list.map((a) => (
            <span key={a.appointmentId} className="hh-booked-tip-row">
              <strong>{a.patientName || "Patient"}</strong>
              <span>Patient code: {a.patientCode || "—"}</span>
            </span>
          ))
        )}
      </span>
    </span>
  );
}

/*
|--------------------------------------------------------------------------
| Merged block (leave / break)
|--------------------------------------------------------------------------
| One block laid over `span` grid rows, showing the exact time once.
|--------------------------------------------------------------------------
*/

function MergedBlock({ type, entry, span }) {
  const isLeave = type === "leave";

  return (
    <span
      className={`hh-status-pill hh-status-${isLeave ? "OnLeave" : "Break"}`}
      style={{
        position: "absolute",
        top: 4,
        left: 8,
        right: 8,
        height: span * ROW_HEIGHT - 8,
        zIndex: 2,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "auto",
        boxSizing: "border-box",
        borderRadius: 14,
        whiteSpace: "normal",
      }}
    >
      <span style={{ textAlign: "center", lineHeight: 1.35 }}>
        <strong style={{ display: "block" }}>{isLeave ? "On Leave" : "Break"}</strong>
        <span style={{ display: "block" }}>
          {formatSlotLabel(entry.start)} – {formatSlotLabel(entry.end)}
        </span>
      </span>
    </span>
  );
}