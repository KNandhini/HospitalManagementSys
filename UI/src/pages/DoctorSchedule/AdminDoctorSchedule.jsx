import { useEffect, useMemo, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";

import Sidebar from "../../components/layout/Sidebar";
import { getDoctors } from "../../api/doctorApi";
import {
  getAppointments,
  bookAppointment,
  cancelAppointment,
  rescheduleAppointment,
} from "../../api/appointmentApi";
import {
  createDoctorSchedule,
  getDoctorSchedule,
  getDoctorConfiguration,
  saveDoctorConfiguration,
  createDoctorBlock,
  updateDoctorScheduleForDate,
} from "../../api/doctorscheduleApi";
import {
  blockToSessions,
  sessionsToBlocks,
} from "../../utils/scheduleconverts"; // adjust path if needed
import { getErrorMessage } from "../../utils/getErrorMessage";
import { useAuth } from "../../context/AuthContext";
import AssignScheduleModal from "./AssignScheduleModal"; // adjust path if needed
import UpdateScheduleModal from "./UpdateScheduleModal"; // adjust path if needed

import "../../styles.css";


/*
|--------------------------------------------------------------------------
| Date / time helpers
|--------------------------------------------------------------------------
*/

const SLOT_MINUTES = 30;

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

function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday-first week
  d.setDate(d.getDate() + diff);
  return d;
}

function extractDatePart(value) {
  if (!value) return "";
  return String(value).split("T")[0];
}

function normalizeTime(value, fallback = "") {
  if (!value) return fallback;
  const parts = String(value).split(":");
  return `${(parts[0] || "0").padStart(2, "0")}:${(parts[1] || "0").padStart(2, "0")}`;
}

function timeToMinutes(time) {
  if (!time) return 0;
  const [h, m] = String(time).split(":");
  return (Number(h) || 0) * 60 + (Number(m) || 0);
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

/*
|--------------------------------------------------------------------------
| Normalizers — read camelCase or PascalCase from the backend
|--------------------------------------------------------------------------
*/

function normalizeDoctor(doc) {
  let availableDays = doc.availableDays ?? doc.AvailableDays ?? [];
  if (typeof availableDays === "string") {
    availableDays = availableDays.split(",").map((d) => d.trim()).filter(Boolean);
  }
  const dayMap = { Sunday: "Sun", Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu", Friday: "Fri", Saturday: "Sat" };
  availableDays = (Array.isArray(availableDays) ? availableDays : []).map((d) => dayMap[d] || d);

  return {
    doctorId: doc.doctorId ?? doc.DoctorId ?? doc.id ?? doc.Id,
    firstName: doc.firstName ?? doc.FirstName ?? "",
    lastName: doc.lastName ?? doc.LastName ?? "",
    specialization: doc.specialization ?? doc.Specialization ?? "",
    qualification: doc.qualification ?? doc.Qualification ?? "",
    yearsOfExperience: doc.yearsOfExperience ?? doc.YearsOfExperience ?? doc.experience ?? "",
    mobileNumber: doc.mobileNumber ?? doc.MobileNumber ?? doc.phoneNumber ?? doc.PhoneNumber ?? "",
    email: doc.email ?? doc.Email ?? "",
    photoUrl: doc.photoUrl ?? doc.PhotoUrl ?? "",
    availableDays,
    availableTimeFrom: normalizeTime(doc.availableTimeFrom ?? doc.AvailableTimeFrom ?? doc.availableFrom),
    availableTimeTo: normalizeTime(doc.availableTimeTo ?? doc.AvailableTimeTo ?? doc.availableTo),
    status: doc.status ?? doc.Status ?? "",
  };
}

function normalizeAppointment(a) {
  return {
    appointmentId: a.appointmentId ?? a.AppointmentId ?? a.id ?? a.Id,
    doctorId: a.doctorId ?? a.DoctorId,
    doctorName: a.doctorName ?? a.DoctorName ?? "",
    patientName: a.patientName ?? a.PatientName ?? a.patient?.firstName ?? "",
    mrn: a.mrn ?? a.MRN ?? a.patientCode ?? "",
    date: extractDatePart(a.date ?? a.Date ?? a.appointmentDate ?? a.AppointmentDate),
    time: normalizeTime(a.time ?? a.Time ?? a.appointmentTime ?? a.AppointmentTime),
    status: a.status ?? a.Status ?? "",
  };
}

function normalizeScheduleBlock(b) {
  const dateFrom = extractDatePart(b.dateFrom ?? b.DateFrom);
  return {
    scheduleId: b.scheduleId ?? b.ScheduleId,
    dateFrom,
    dateTo: extractDatePart(b.dateTo ?? b.DateTo) || dateFrom,
    timeFrom: normalizeTime(b.timeFrom ?? b.TimeFrom),
    timeTo: normalizeTime(b.timeTo ?? b.TimeTo),
    slotDurationMinutes: Number(b.slotDurationMinutes ?? b.SlotDurationMinutes) || SLOT_MINUTES,
    appointmentTypes: b.appointmentTypes ?? b.AppointmentTypes ?? [],
    repeatWeekly: b.repeatWeekly ?? b.RepeatWeekly ?? false,
    status: b.status ?? b.Status ?? "Active",
    reason: b.reason ?? b.Reason ?? "",
    allowBooking: b.allowBooking ?? b.AllowBooking ?? true,
    timezone: b.timezone ?? b.Timezone ?? "",
    availableDays: b.availableDays ?? b.AvailableDays ?? [],
    breaks: b.breaks ?? b.Breaks ?? [],
  };
}

function blockAppliesToDate(block, iso) {
  const dayKey = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${iso}T00:00:00`).getDay()];
  if (block.availableDays?.length && !block.availableDays.includes(dayKey)) return false;
  if (block.repeatWeekly) {
    const scheduleDay = new Date(`${block.dateFrom}T00:00:00`).getDay();
    const currentDay = new Date(`${iso}T00:00:00`).getDay();
    return scheduleDay === currentDay && iso >= block.dateFrom;
  }
  return iso >= block.dateFrom && iso <= block.dateTo;
}

// One row of the weekly configuration (GET .../configuration)
const CFG_DAY = {
  Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7,
  Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 7,
};

function normalizeConfigRow(r) {
  const rawDay = r.dayOfWeek ?? r.DayOfWeek;
  return {
    dayNum: Number(rawDay) || CFG_DAY[rawDay] || 0, // 1 = Mon ... 7 = Sun
    timeFrom: normalizeTime(r.startTime ?? r.StartTime),
    timeTo: normalizeTime(r.endTime ?? r.EndTime),
    slotMinutes: Number(r.slotMinutes ?? r.SlotMinutes) || SLOT_MINUTES,
    allowBooking: r.allowBooking ?? r.AllowBooking ?? true,
    breakFrom: normalizeTime(r.breakStartTime ?? r.BreakStartTime),
    breakTo: normalizeTime(r.breakEndTime ?? r.BreakEndTime),
  };
}

// Slots between from and to, minus any slot that overlaps the break
function countSlots(from, to, slot, breakFrom, breakTo) {
  const f = timeToMinutes(from);
  const t = timeToMinutes(to);
  if (!from || !to || !slot || t <= f) return 0;
  const total = Math.floor((t - f) / slot);
  if (!breakFrom || !breakTo) return total;
  const bf = timeToMinutes(breakFrom);
  const bt = timeToMinutes(breakTo);
  let blocked = 0;
  for (let i = 0; i < total; i += 1) {
    const a = f + i * slot;
    if (a < bt && a + slot > bf) blocked += 1;
  }
  return total - blocked;
}

/*
|--------------------------------------------------------------------------
| Main component
|--------------------------------------------------------------------------
| Header "Assign Schedule"   -> AssignScheduleModal  (weekly, repeats)
| Quick Actions "Update Schedule" -> UpdateScheduleModal (one date)
|--------------------------------------------------------------------------
*/

export default function AdminDoctorSchedule() {
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [scheduleBlocksByDoctor, setScheduleBlocksByDoctor] = useState({});
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingGrid, setLoadingGrid] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Weekly template (Assign Schedule popup) — separate from the dated grid data
  const [configBlocksByDoctor, setConfigBlocksByDoctor] = useState({});
  const [submitError, setSubmitError] = useState("");

  // Saved weekly configuration of EVERY doctor — drives the grid:
  // a weekday with start + end time shows as available, otherwise blank.
  const [configRowsByDoctor, setConfigRowsByDoctor] = useState({});

  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selectedDayISO, setSelectedDayISO] = useState(() => toISODate(new Date()));
  const [selectedDoctorId, setSelectedDoctorId] = useState(null);

  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState(null);

  const [modal, setModal] = useState(null); // "availability" | "block" | "reschedule" | "addAppointment"
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleQueue, setRescheduleQueue] = useState([]); // remaining appointments to reschedule after a leave block

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const weekEndISO = toISODate(days[6]);
  const weekStartISO = toISODate(days[0]);

  /*
  |--------------------------------------------------------------------------
  | Load doctors
  |--------------------------------------------------------------------------
  */

  const loadDoctors = useCallback(() => {
    setLoadingDoctors(true);
    setLoadError(null);
    getDoctors()
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.items || [];
        const normalized = list.map(normalizeDoctor);
        setDoctors(normalized);
        setSelectedDoctorId((prev) => prev || normalized[0]?.doctorId || null);
      })
      .catch((err) => {
        setDoctors([]);
        setLoadError(getErrorMessage(err));
      })
      .finally(() => setLoadingDoctors(false));
  }, []);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  /*
  |--------------------------------------------------------------------------
  | Load the weekly configuration (template) for the Assign Schedule popup
  |--------------------------------------------------------------------------
  */

  const loadConfiguration = useCallback(async (doctorId) => {
    if (!doctorId) return;
    try {
      const res = await getDoctorConfiguration(doctorId);
      const rows = Array.isArray(res.data) ? res.data : res.data?.sessions || [];
      setConfigBlocksByDoctor((prev) => ({
        ...prev,
        [doctorId]: sessionsToBlocks(rows),
      }));
      setSubmitError("");
    } catch (err) {
      // Leave the key unset so a save is blocked instead of wiping the template
      setSubmitError(`Couldn't load the saved schedule: ${getErrorMessage(err)}`);
    }
  }, []);

  // Load when the popup opens
  useEffect(() => {
    if (modal === "availability") loadConfiguration(selectedDoctorId);
  }, [modal, selectedDoctorId, loadConfiguration]);

  // Load every doctor's configuration for the grid
  const loadAllConfigurations = useCallback(async () => {
    if (!doctors.length) {
      setConfigRowsByDoctor({});
      return;
    }
    const results = await Promise.all(
      doctors.map((doc) =>
        getDoctorConfiguration(doc.doctorId)
          .then((res) => (Array.isArray(res.data) ? res.data : res.data?.sessions || []))
          .catch((err) => {
            console.error(`[Configuration] doctorId=${doc.doctorId} failed:`, err.response?.status, err.response?.data || err.message);
            return [];
          })
      )
    );
    const map = {};
    doctors.forEach((doc, i) => {
      map[doc.doctorId] = results[i].map(normalizeConfigRow);
    });
    setConfigRowsByDoctor(map);
  }, [doctors]);

  useEffect(() => {
    loadAllConfigurations();
  }, [loadAllConfigurations]);

  /*
  |--------------------------------------------------------------------------
  | Load appointments + per-doctor schedule blocks whenever the doctor
  | list or the visible week changes.
  |--------------------------------------------------------------------------
  */

  const loadGridData = useCallback(() => {
    if (!doctors.length) {
      setAppointments([]);
      setScheduleBlocksByDoctor({});
      return;
    }
    setLoadingGrid(true);

    const appointmentsPromise = getAppointments()
      .then((res) => {
        console.log("[Appointments] raw response:", res.data);
        return res;
      })
      .catch((err) => {
        console.error("[Appointments] request failed:", err.response?.status, err.response?.data || err.message);
        return { data: [] };
      });

    const schedulePromises = doctors.map((doc) =>
      getDoctorSchedule(doc.doctorId, weekStartISO, weekEndISO)
        .then((res) => {
          console.log(
            `[DoctorSchedule] doctorId=${doc.doctorId} (${doc.firstName} ${doc.lastName}) ${weekStartISO} → ${weekEndISO} | status ${res.status}:`,
            res.data
          );
          return res;
        })
        .catch((err) => {
          console.error(
            `[DoctorSchedule] doctorId=${doc.doctorId} (${doc.firstName} ${doc.lastName}) request FAILED:`,
            err.response?.status,
            err.response?.data || err.message
          );
          return { data: [] };
        })
    );

    Promise.all([appointmentsPromise, Promise.all(schedulePromises)])
      .then(([apptRes, scheduleResList]) => {
        const apptList = Array.isArray(apptRes.data) ? apptRes.data : apptRes.data?.items || [];
        setAppointments(apptList.map(normalizeAppointment));

        const byDoctor = {};
        doctors.forEach((doc, i) => {
          const raw = scheduleResList[i]?.data;
          const list = Array.isArray(raw) ? raw : raw?.items || [];
          byDoctor[doc.doctorId] = list.map(normalizeScheduleBlock);
        });
        console.log("[DoctorSchedule] normalized blocks by doctorId:", byDoctor);
        setScheduleBlocksByDoctor(byDoctor);
      })
      .finally(() => setLoadingGrid(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctors, weekStartISO, weekEndISO]);

  useEffect(() => {
    loadGridData();
  }, [loadGridData]);

  /*
  |--------------------------------------------------------------------------
  | Build the week grid: { [doctorId]: { [iso]: cellInfo } }
  |--------------------------------------------------------------------------
  */

  const weekGrid = useMemo(() => {
    const grid = {};

    doctors.forEach((doc) => {
      grid[doc.doctorId] = {};
      const blocks = scheduleBlocksByDoctor[doc.doctorId] || [];

      days.forEach((date) => {
        const iso = toISODate(date);

        const leaveBlocks = blocks.filter((b) => b.status === "OnLeave" && blockAppliesToDate(b, iso));
        const activeOverride = blocks.find((b) => b.status === "Active" && blockAppliesToDate(b, iso));

        const dayAppointments = appointments.filter(
          (a) =>
            String(a.doctorId) === String(doc.doctorId) &&
            a.date === iso &&
            String(a.status).toLowerCase() !== "cancelled"
        );
        const booked = dayAppointments.length;

        // Availability comes ONLY from the DoctorSchedule records (Active blocks).
        // If the doctor has no schedule for the day but has real appointments,
        // derive the range from those appointments. Otherwise: Not Available.
        const apptMinutes = dayAppointments.filter((a) => a.time).map((a) => timeToMinutes(a.time));
        const apptFrom = apptMinutes.length ? Math.min(...apptMinutes) : null;
        const apptTo = apptMinutes.length ? Math.max(...apptMinutes) + SLOT_MINUTES : null;
        const toHHMM = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

        // Weekly configuration for this weekday (1 = Mon ... 7 = Sun).
        // A record with start + end time means the doctor is available.
        const cfgDay = date.getDay() === 0 ? 7 : date.getDay();
        const cfg = (configRowsByDoctor[doc.doctorId] || []).find(
          (c) => c.dayNum === cfgDay && c.timeFrom && c.timeTo && c.allowBooking
        );

        const slotMinutes = activeOverride?.slotDurationMinutes || cfg?.slotMinutes || SLOT_MINUTES;
        const from = activeOverride?.timeFrom || cfg?.timeFrom || (apptFrom !== null ? toHHMM(apptFrom) : "");
        const to = activeOverride?.timeTo || cfg?.timeTo || (apptTo !== null ? toHHMM(apptTo) : "");
        const hasHours = !!from && !!to;
        const workingDay = hasHours && (!!activeOverride || !!cfg || booked > 0);
        const fromMin = timeToMinutes(from);
        const toMin = timeToMinutes(to);
        const useCfgBreak = !activeOverride && !!cfg;
        const baseSlots = hasHours
          ? countSlots(from, to, slotMinutes, useCfgBreak ? cfg.breakFrom : "", useCfgBreak ? cfg.breakTo : "")
          : 0;
        const totalSlots = hasHours ? Math.max(baseSlots, booked) : 0;

        let fullDayLeave = false;
        if (leaveBlocks.length) {
          fullDayLeave = leaveBlocks.some((b) => {
            const bFrom = b.timeFrom ? timeToMinutes(b.timeFrom) : 0;
            const bTo = b.timeTo ? timeToMinutes(b.timeTo) : 24 * 60;
            return bFrom <= fromMin && bTo >= toMin;
          });
        }

        let status;
        if (leaveBlocks.length && fullDayLeave) {
          status = "OnLeave";
        } else if (!workingDay) {
          status = "NotAvailable";
        } else if (leaveBlocks.length) {
          status = "PartialLeave";
        } else {
          status = totalSlots && booked / totalSlots >= 0.6 ? "HighBooked" : "Booked";
        }

        grid[doc.doctorId][iso] = {
          status,
          from,
          to,
          totalSlots,
          booked,
          available: Math.max(0, totalSlots - booked),
          appointments: dayAppointments,
        };
      });
    });

    return grid;
  }, [doctors, days, scheduleBlocksByDoctor, configRowsByDoctor, appointments]);

  /*
  |--------------------------------------------------------------------------
  | Stats — TODAY only
  |--------------------------------------------------------------------------
  | Note: these read from weekGrid, which only holds the visible week.
  | If you navigate to another week the cards will show zeros. To make
  | them follow the day clicked in the grid, use `selectedDayISO` instead
  | of today's date below (and add it to the dependency array).
  |--------------------------------------------------------------------------
  */

  const stats = useMemo(() => {
    const todayISO = toISODate(new Date());

    let totalSlots = 0;
    let bookedSlots = 0;
    let doctorsWorkingToday = 0;
    let fullLeave = 0;
    let partialLeave = 0;

    doctors.forEach((doc) => {
      const cell = (weekGrid[doc.doctorId] || {})[todayISO];
      if (!cell) return;

      if (cell.status === "OnLeave") {
        fullLeave += 1;
      } else if (cell.status !== "NotAvailable") {
        doctorsWorkingToday += 1;
        if (cell.status === "PartialLeave") partialLeave += 1;
        totalSlots += cell.totalSlots;
        bookedSlots += cell.booked;
      }
    });

    const isActive = (a) => String(a.status).toLowerCase() !== "cancelled";
    const yesterdayISO = toISODate(addDays(new Date(), -1));

    const totalAppointments = appointments.filter((a) => a.date === todayISO && isActive(a)).length;
    const yesterdayCount = appointments.filter((a) => a.date === yesterdayISO && isActive(a)).length;
    const pctChange =
      yesterdayCount > 0 ? Math.round(((totalAppointments - yesterdayCount) / yesterdayCount) * 100) : null;

    const availableSlots = Math.max(0, totalSlots - bookedSlots);

    return {
      totalAppointments,
      pctChange,
      bookedSlots,
      bookedPct: totalSlots ? Math.round((bookedSlots / totalSlots) * 100) : 0,
      availableSlots,
      availablePct: totalSlots ? Math.round((availableSlots / totalSlots) * 100) : 0,
      doctorsAvailableToday: doctorsWorkingToday,
      doctorsTotal: doctors.length,
      fullLeaveEntries: fullLeave,
      partialLeaveEntries: partialLeave,
      onLeaveTodayCount: fullLeave,
    };
  }, [doctors, weekGrid, appointments]);

  const sortedDoctors = useMemo(
    () =>
      [...doctors].sort((a, b) =>
        `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
      ),
    [doctors]
  );

  const selectedDoctor = doctors.find((d) => d.doctorId === selectedDoctorId) || doctors[0] || null;

  const todaysAppointments = useMemo(() => {
    if (!selectedDoctor) return [];
    const cell = (weekGrid[selectedDoctor.doctorId] || {})[selectedDayISO];
    return (cell?.appointments || []).slice().sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  }, [weekGrid, selectedDoctor, selectedDayISO]);

  const selectedDoctorWeekStats = useMemo(() => {
    if (!selectedDoctor) return { booked: 0, available: 0, total: 0 };
    const row = weekGrid[selectedDoctor.doctorId] || {};
    let booked = 0;
    let total = 0;
    days.forEach((date) => {
      const cell = row[toISODate(date)];
      if (!cell || cell.status === "NotAvailable" || cell.status === "OnLeave") return;
      booked += cell.booked;
      total += cell.totalSlots;
    });
    return { booked, total, available: Math.max(0, total - booked) };
  }, [weekGrid, selectedDoctor, days]);

  /*
  |--------------------------------------------------------------------------
  | Actions
  |--------------------------------------------------------------------------
  */

  const rangeLabel = `${days[0].toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} – ${days[6].toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;

  const notify = (title, text) => {
    setNotification({ title, text });
  };

  const refreshAfterChange = () => {
    loadGridData();
    loadAllConfigurations();
  };

  /*
  |--------------------------------------------------------------------------
  | Assign Schedule -> weekly configuration
  |--------------------------------------------------------------------------
  | The API stores ONE template per doctor and PUT replaces all of it, so we
  | send the other saved blocks too (minus any weekday this save replaces).
  |--------------------------------------------------------------------------
  */

  const handleSaveAvailability = async (payload) => {
    setSaving(true);
    setSubmitError("");
    try {
      // If the saved blocks haven't loaded, saving now would delete the
      // doctor's other weekdays — refuse instead.
      if (!(payload.doctorId in configBlocksByDoctor)) {
        throw new Error("The saved schedule hasn't loaded yet. Please try again.");
      }

      const kept = configBlocksByDoctor[payload.doctorId]
        .filter((b) => b.scheduleId !== payload.scheduleId) // the block being edited is replaced
        .map((b) => ({
          ...b,
          availableDays: b.availableDays.filter((d) => !payload.availableDays.includes(d)),
        }))
        .flatMap(blockToSessions);

      const sessions = [...kept, ...blockToSessions(payload)].sort(
        (a, b) => a.dayOfWeek - b.dayOfWeek
      );

      if (!sessions.length) {
        throw new Error("No working days to save. Select at least one day.");
      }

      // sessions is the array itself; the API wraps it as { sessions }
      await saveDoctorConfiguration(payload.doctorId, sessions);

      await loadConfiguration(payload.doctorId);
      setModal(null);
      refreshAfterChange();
      notify(
        "Schedule Saved",
        "Weekly schedule saved. It repeats every week until you change it."
      );
    } catch (err) {
      setSubmitError(getErrorMessage(err)); // shown inside the popup
    } finally {
      setSaving(false);
    }
  };

  const closeAvailability = () => {
    setModal(null);
    setSubmitError("");
  };

  /*
  |--------------------------------------------------------------------------
  | Update Schedule -> change for ONE date
  |--------------------------------------------------------------------------
  | blocks : parts of the normal hours that are NOT available that day
  |          (LateArrival / Leave with a time range)  -> createDoctorBlock
  | extra  : hours outside the normal hours that ARE available
  |          (ExtraHours / ExtraDay)                  -> updateDoctorScheduleForDate
  |--------------------------------------------------------------------------
  */

  const handleUpdateDate = async ({ doctorId, date, reason, blocks, extra }) => {
    setSaving(true);
    setSubmitError("");
    try {
      let affected = 0;

      for (const b of blocks) {
        const res = await createDoctorBlock(doctorId, {
          dateFrom: date,
          dateTo: date,
          blockType: b.blockType,
          timeFrom: b.timeFrom,
          timeTo: b.timeTo,
          reason: reason || null,
        });
        affected += res.data?.affectedAppointments ?? res.data?.AffectedAppointments ?? 0;
      }

      if (extra) {
        await updateDoctorScheduleForDate(doctorId, {
          scheduleDate: date,
          entryType: extra.entryType,
          sessions: extra.sessions,
          reason: reason || null,
        });
      }

      setModal(null);
      refreshAfterChange();
      notify(
        "Schedule Updated",
        `Schedule changed for ${date}.` +
          (affected > 0
            ? ` ${affected} appointment(s) fall in the blocked time and need rescheduling.`
            : "")
      );
    } catch (err) {
      setSubmitError(getErrorMessage(err)); // shown inside the popup
    } finally {
      setSaving(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Block Calendar / Doctor Leave
  |--------------------------------------------------------------------------
  | affected: the full appointment objects covered by the leave range,
  | so "Reschedule" can walk the doctor through them one at a time and
  | "Cancel" can report which ones actually failed.
  |--------------------------------------------------------------------------
  */

  const handleBlockCalendar = async (payload, affected, action) => {
    setSaving(true);
    try {
      await createDoctorSchedule({ ...payload, status: "OnLeave" });

      let cancelledCount = 0;
      let failedCount = 0;

      if (action === "cancel" && affected.length) {
        const results = await Promise.allSettled(
          affected.map((a) => cancelAppointment(a.appointmentId))
        );
        cancelledCount = results.filter((r) => r.status === "fulfilled").length;
        failedCount = results.length - cancelledCount;
      }

      refreshAfterChange();

      if (action === "reschedule" && affected.length) {
        // Walk the doctor through every affected appointment, one at a time.
        setRescheduleTarget(affected[0]);
        setRescheduleQueue(affected.slice(1));
        setModal("reschedule");
        notify(
          "Leave Saved",
          `Doctor marked on leave from ${payload.dateFrom} to ${payload.dateTo}. ${affected.length} appointment(s) need a new slot — reschedule them now.`
        );
      } else {
        setModal(null);
        notify(
          "Schedule Updated",
          `Doctor marked on leave from ${payload.dateFrom} to ${payload.dateTo}.` +
            (action === "cancel" && affected.length
              ? ` ${cancelledCount} appointment(s) cancelled${failedCount ? `, ${failedCount} failed to cancel` : ""}.`
              : "")
        );
      }
    } catch (err) {
      Swal.fire({ icon: "error", title: "Couldn't block calendar", text: getErrorMessage(err), confirmButtonColor: "var(--color-primary)" });
    } finally {
      setSaving(false);
    }
  };

  const handleReschedule = async (appointment, newDate, newTime, reason) => {
    setSaving(true);
    try {
      await rescheduleAppointment(appointment.appointmentId, { date: newDate, time: newTime, reason });
      refreshAfterChange();
      notify("Schedule Updated", `${appointment.patientName}'s appointment moved to ${newDate}, ${formatSlotLabel(timeToMinutes(newTime))}.`);

      if (rescheduleQueue.length) {
        // more appointments were affected by the same leave block — move to the next one
        setRescheduleTarget(rescheduleQueue[0]);
        setRescheduleQueue((q) => q.slice(1));
      } else {
        setModal(null);
        setRescheduleTarget(null);
      }
    } catch (err) {
      Swal.fire({ icon: "error", title: "Couldn't reschedule", text: getErrorMessage(err), confirmButtonColor: "var(--color-primary)" });
    } finally {
      setSaving(false);
    }
  };

  const handleAddAppointment = async (payload) => {
    setSaving(true);
    try {
      await bookAppointment(payload);
      setModal(null);
      refreshAfterChange();
      notify("Appointment Added", `New appointment booked for ${payload.patientName} on ${payload.date}.`);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Couldn't add appointment", text: getErrorMessage(err), confirmButtonColor: "var(--color-primary)" });
    } finally {
      setSaving(false);
    }
  };

  const openReschedule = (appointment) => {
    setRescheduleTarget(appointment);
    setRescheduleQueue([]);
    setModal("reschedule");
  };

  const closeReschedule = () => {
    setModal(null);
    setRescheduleTarget(null);
    setRescheduleQueue([]);
  };

  /*
  |--------------------------------------------------------------------------
  | Render
  |--------------------------------------------------------------------------
  */

  return (
    <div className="hh-shell">
      <Sidebar />

      <div className="hh-shell-main">
        <AdsTopHeader notificationCount={loadError ? 1 : 0} />

        <div className="ads-content">
          {/* ============================== HEADER ============================== */}
          <div className="app-header">
            <div>
              <h1>Doctor Schedule</h1>
              <p>View and manage doctors' availability, appointments and schedule updates.</p>
            </div>

            <div className="ads-header-actions">
              <button className="btn btn-secondary" onClick={() => setModal("block")}>
                🗓️ Block Calendar
              </button>
              <button className="btn btn-secondary" onClick={() => setModal("availability")}>
                ➕ Assign Schedule
              </button>
              
            </div>
          </div>

          {loadError && (
            <div className="ads-demo-banner">
              Couldn't load doctors from the server: {loadError}
            </div>
          )}

          {/* ============================== STATS (TODAY) ============================== */}
          <div className="app-stats">
            <StatCard icon="🩺" label="Doctors Available" tone="accent" value={`${stats.doctorsAvailableToday} / ${stats.doctorsTotal}`} sub="Today" />
            <StatCard icon="📅" label="Total Appointments" tone="success" value={stats.totalAppointments} sub={stats.pctChange === null ? "Today" : `${stats.pctChange >= 0 ? "↑" : "↓"} ${Math.abs(stats.pctChange)}% than yesterday`} />
            <StatCard icon="✅" label="Booked Slots" tone="purple" value={stats.bookedSlots} sub={`${stats.bookedPct}% of today's slots`} />
            <StatCard icon="🕐" label="Available Slots" tone="primary" value={stats.availableSlots} sub={`${stats.availablePct}% of today's slots`} />
            <StatCard icon="🧍" label="Doctors on Leave" tone="warning" value={stats.onLeaveTodayCount} sub={`${stats.partialLeaveEntries} partial • ${stats.fullLeaveEntries} full day`} />
          </div>

          <div className="ads-body">
            {/* ============================== GRID PANEL ============================== */}
            <div className="ads-grid-panel">
              <div className="ads-grid-toolbar">
                <div className="hh-week-nav">
                  <button className="btn btn-secondary btn-icon" onClick={() => setWeekStart((w) => addDays(w, -7))} aria-label="Previous week">‹</button>
                  <span className="hh-week-nav-label">{rangeLabel}</span>
                  <button className="btn btn-secondary btn-icon" onClick={() => setWeekStart((w) => addDays(w, 7))} aria-label="Next week">›</button>
                </div>

                <button className="btn btn-secondary" onClick={() => { setWeekStart(startOfWeek(new Date())); setSelectedDayISO(toISODate(new Date())); }}>
                  Today
                </button>

                <div className="sched-view-toggle">
                  <button className="active">Week</button>
                </div>
              </div>

              <div className="ads-table-wrap">
                {loadingDoctors ? (
                  <div className="app-loading">Loading doctors…</div>
                ) : (
                  <table className="ads-table">
                    <thead>
                      <tr>
                        <th className="ads-th-doctor">Doctor</th>
                        {days.map((date) => {
                          const iso = toISODate(date);
                          return (
                            <th key={iso} className={iso === selectedDayISO ? "active" : ""} onClick={() => setSelectedDayISO(iso)}>
                              <div>{formatDayLabel(date)}</div>
                              <div className="ads-th-daynum">{date.getDate()} {date.toLocaleDateString(undefined, { month: "short" })}</div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedDoctors.map((doc) => (
                        <tr key={doc.doctorId} className={doc.doctorId === selectedDoctorId ? "active" : ""}>
                          <td className="ads-td-doctor" onClick={() => setSelectedDoctorId(doc.doctorId)}>
                            <span className="ads-avatar">{(doc.firstName[0] || "?")}{(doc.lastName[0] || "")}</span>
                            <div>
                              <div className="ads-doc-name">Dr. {doc.firstName} {doc.lastName}</div>
                              <div className="ads-doc-role">{doc.specialization}</div>
                            </div>
                          </td>
                          {days.map((date) => {
                            const iso = toISODate(date);
                            const cell = (weekGrid[doc.doctorId] || {})[iso] || {};
                            return (
                              <td key={iso} className={`ads-cell ${iso === selectedDayISO ? "active" : ""}`} onClick={() => setSelectedDayISO(iso)}>
                                <GridCell cell={cell} />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {loadingGrid && !loadingDoctors && <div className="ads-grid-loading">Refreshing schedule…</div>}
              </div>

              {/* ============================== LEGEND ============================== */}
              <div className="hh-legend-bar">
                <div className="hh-legend-items">
                  <LegendDot tone="normal" /> Available
                  <LegendDot tone="high" /> Booked
                  <LegendDot tone="leave" /> On Leave
                </div>
                <button className="btn btn-secondary" onClick={() => setModal("addAppointment")}>
                  👁 View Appointment Details
                </button>
              </div>
            </div>

            {/* ============================== SIDE PANEL ============================== */}
            <aside className="ads-side-panel">
              {selectedDoctor && (
                <div className="ads-doctor-card">
                  <div className="ads-doctor-card-top">
                    {selectedDoctor.photoUrl ? (
                      <img src={selectedDoctor.photoUrl} alt="" className="ads-doctor-photo" />
                    ) : (
                      <span className="ads-doctor-photo ads-doctor-photo-initials">{selectedDoctor.firstName[0]}{selectedDoctor.lastName[0]}</span>
                    )}
                    {selectedDoctor.status && <span className="badge badge-success">{selectedDoctor.status}</span>}
                  </div>
                  <div className="ads-doctor-name">Dr. {selectedDoctor.firstName} {selectedDoctor.lastName}</div>
                  <div className="ads-doctor-role">{selectedDoctor.specialization}</div>

                  <ul className="ads-doctor-meta">
                    {selectedDoctor.qualification && <li>🎓 {selectedDoctor.qualification}</li>}
                    {selectedDoctor.yearsOfExperience !== "" && <li>🕒 {selectedDoctor.yearsOfExperience}+ Years Experience</li>}
                    {selectedDoctor.mobileNumber && <li>📞 {selectedDoctor.mobileNumber}</li>}
                    {selectedDoctor.email && <li>✉️ {selectedDoctor.email}</li>}
                  </ul>

                  <Link
                    to="/myschedule"
                    state={{ doctor: selectedDoctor }}
                    className="ads-mysched-link"
                  >
                    Open in My Schedule view →
                  </Link>
                </div>
              )}

              <div className="ads-panel-block">
                <div className="ads-panel-block-head">
                  <span>Today's Appointments</span>
                  <Link to="/appointments">View All</Link>
                </div>
                {todaysAppointments.length === 0 ? (
                  <div className="ads-empty-note">No appointments for this day.</div>
                ) : (
                  <ul className="ads-appt-list">
                    {todaysAppointments.slice(0, 5).map((a) => (
                      <li key={a.appointmentId}>
                        <span className="ads-appt-dot" />
                        <span className="ads-appt-time">{a.time ? formatSlotLabel(timeToMinutes(a.time)) : "—"}</span>
                        <span className="ads-appt-name">{a.patientName || "—"}</span>
                        <button className="ads-appt-menu" onClick={() => openReschedule(a)} title="Reschedule">⋯</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="ads-mini-stats">
                <MiniStat value={selectedDoctorWeekStats.available} label="Available Slots" />
                <MiniStat value={selectedDoctorWeekStats.booked} label="Booked Slots" />
                <MiniStat value={selectedDoctorWeekStats.total} label="Total Slots" />
              </div>

              <div className="ads-panel-block">
                <div className="ads-panel-block-head"><span>Quick Actions</span></div>
                <div className="ads-quick-actions">
                  <button onClick={() => setModal("update")}>🗓️ Update Schedule <span>›</span></button>
                  <button onClick={() => setModal("block")}>🚫 Block Calendar <span>›</span></button>
                  <button
                    onClick={() => (todaysAppointments[0] ? openReschedule(todaysAppointments[0]) : notify("Nothing to reschedule", "Pick a day with an appointment first."))}
                  >
                    🔁 Reschedule Appointment <span>›</span>
                  </button>
                </div>
              </div>

              {notification && (
                <div className="ads-notification">
                  <div className="ads-notification-title">✅ {notification.title}</div>
                  <div className="ads-notification-text">{notification.text}</div>
                  <button className="btn btn-primary" onClick={() => setNotification(null)}>OK</button>
                </div>
              )}

              <div className="ads-tips">
                <div className="ads-tips-title">💡 Quick Tips</div>
                <ul>
                  <li>Doctors can update their availability from their dashboard.</li>
                  <li>You can block a time slot for meetings, training or leave.</li>
                  <li>Patients will be notified automatically for any changes.</li>
                  <li>Reschedule or cancel existing appointments as needed.</li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {modal === "availability" && (
        <AssignScheduleModal
          doctors={doctors}
          defaultDoctorId={selectedDoctorId}
          scheduleBlocksByDoctor={configBlocksByDoctor} // weekly template blocks, not the dated grid data
          saving={saving}
          submitError={submitError}
          onDoctorChange={loadConfiguration}
          onClose={closeAvailability}
          onSubmit={handleSaveAvailability}
        />
      )}
      {modal === "update" && (
        <UpdateScheduleModal
          doctors={doctors}
          defaultDoctorId={selectedDoctorId}
          configRowsByDoctor={configRowsByDoctor}
          saving={saving}
          submitError={submitError}
          onClose={() => {
            setModal(null);
            setSubmitError("");
          }}
          onSubmit={handleUpdateDate}
        />
      )}
     {modal === "block" && (
  <BlockCalendarModal
    doctors={doctors}
    defaultDoctorId={selectedDoctorId}
    appointments={appointments}
    configRowsByDoctor={configRowsByDoctor}
    saving={saving}
    onClose={() => setModal(null)}
    onSubmit={handleBlockCalendar}
  />
)}
      {modal === "reschedule" && rescheduleTarget && (
        <RescheduleModal
          key={rescheduleTarget.appointmentId}
          appointment={rescheduleTarget}
          remainingCount={rescheduleQueue.length}
          saving={saving}
          onClose={closeReschedule}
          onSubmit={handleReschedule}
        />
      )}
      {modal === "addAppointment" && (
        <AddAppointmentModal doctors={doctors} defaultDoctorId={selectedDoctorId} saving={saving} onClose={() => setModal(null)} onSubmit={handleAddAppointment} />
      )}
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Small presentational pieces
|--------------------------------------------------------------------------
*/

function AdsTopHeader({ notificationCount = 0 }) {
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
        <IconSearch />
        <input placeholder="Search patients, doctors, MRN…" />
      </div>
      <div className="hh-topheader-right">
        <button className="hh-topheader-bell" aria-label="Notifications">
          <IconBell />
          {notificationCount > 0 && <span className="hh-topheader-badge">{notificationCount}</span>}
        </button>
        <button className="hh-topheader-profile">
          <span className="hh-topheader-avatar hh-topheader-avatar-initials">{initials}</span>
          <div className="hh-topheader-profile-text">
            <div className="hh-topheader-name">{name}</div>
            <div className="hh-topheader-role">{role}</div>
          </div>
          <IconChevronDown />
        </button>
      </div>
    </header>
  );
}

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

function MiniStat({ value, label }) {
  return (
    <div className="ads-mini-stat">
      <div className="ads-mini-stat-value">{value}</div>
      <div className="ads-mini-stat-label">{label}</div>
    </div>
  );
}

function LegendDot({ tone }) {
  return <span className={`hh-legend-dot ads-dot-${tone}`} />;
}

function GridCell({ cell }) {
  if (!cell.status) return <span className="ads-cell-empty">—</span>;

  if (cell.status === "OnLeave") {
    return (
      <div className="ads-cell-box ads-cell-leave">
        <div className="ads-cell-badge">On Leave</div>
        <div className="ads-cell-sub">(Full Day)</div>
      </div>
    );
  }

  // No start/end time saved for this weekday -> blank cell
  if (cell.status === "NotAvailable") {
    return <span className="ads-cell-empty" />;
  }

  const tone = cell.status === "HighBooked" ? "high" : "normal";
  return (
    <div className={`ads-cell-box ads-cell-${tone} ${cell.status === "PartialLeave" ? "ads-cell-partial-leave" : ""}`}>
      <div className="ads-cell-badge">Available</div>
    </div>
  );
}

function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function IconBell() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8.5a6 6 0 0 0-12 0c0 5.5-2 7-2 7h16s-2-1.5-2-7Z" />
      <path d="M10.3 20a1.9 1.9 0 0 0 3.4 0" />
    </svg>
  );
}

function IconChevronDown() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/*
|--------------------------------------------------------------------------
| Modal: Block Calendar / Doctor Leave
|--------------------------------------------------------------------------
*/

const LEAVE_REASONS = ["On Leave", "Conference", "Emergency", "Personal", "Training"];

function BlockCalendarModal({ doctors, defaultDoctorId, appointments, saving, onClose, onSubmit }) {
  const todayISO = toISODate(new Date());
  const [doctorId, setDoctorId] = useState(defaultDoctorId || doctors[0]?.doctorId || "");
  const [reason, setReason] = useState(LEAVE_REASONS[0]);
  const [dateFrom, setDateFrom] = useState(todayISO);
  const [dateTo, setDateTo] = useState(todayISO);
  const [action, setAction] = useState("reschedule"); // "reschedule" | "cancel"
  const [notifyPatients, setNotifyPatients] = useState(true);

  const affected = appointments.filter(
    (a) =>
      String(a.doctorId) === String(doctorId) &&
      a.date >= dateFrom &&
      a.date <= dateTo &&
      String(a.status).toLowerCase() !== "cancelled"
  );

  const submit = (e) => {
    e.preventDefault();
    onSubmit(
      { doctorId, dateFrom, dateTo, timeFrom: "00:00", timeTo: "23:59", status: "OnLeave", reason, repeatWeekly: false },
      affected, // pass the full appointment objects, not just ids
      action
    );
  };

  return (
    <div className="app-modal-overlay" onClick={onClose}>
      <div className="app-modal app-modal-sm" onClick={(e) => e.stopPropagation()}>
        <form onSubmit={submit}>
          <div className="app-modal-header">
            <h2>Block Calendar / Doctor Leave</h2>
            <button type="button" className="btn-icon" onClick={onClose}>✕</button>
          </div>
          <div className="app-modal-body">
            <div className="field" style={{ marginBottom: 14 }}>
              <label>Doctor</label>
              <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                {doctors.map((d) => (
                  <option key={d.doctorId} value={d.doctorId}>Dr. {d.firstName} {d.lastName}</option>
                ))}
              </select>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Reason</label>
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                {LEAVE_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Date Range</label>
              <div className="app-form-grid">
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </div>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Affected Appointments {affected.length > 0 && `(${affected.length})`}</label>

              {affected.length > 0 && (
                <ul className="ads-affected-list" style={{ marginBottom: 8 }}>
                  {affected.slice(0, 5).map((a) => (
                    <li key={a.appointmentId} style={{ fontSize: 13, color: "var(--color-text-muted, #666)" }}>
                      {a.date}{a.time ? `, ${formatSlotLabel(timeToMinutes(a.time))}` : ""} — {a.patientName || "—"}
                    </li>
                  ))}
                  {affected.length > 5 && (
                    <li style={{ fontSize: 13, color: "var(--color-text-muted, #666)" }}>
                      + {affected.length - 5} more
                    </li>
                  )}
                </ul>
              )}

              <label className="hh-panel-checkbox" style={{ marginBottom: 6 }}>
                <input type="radio" name="ads-action" checked={action === "reschedule"} onChange={() => setAction("reschedule")} /> Reschedule (notify patients)
              </label>
              <label className="hh-panel-checkbox">
                <input type="radio" name="ads-action" checked={action === "cancel"} onChange={() => setAction("cancel")} /> Cancel (notify patients)
              </label>
            </div>

            <label className="hh-panel-checkbox">
              <input type="checkbox" checked={notifyPatients} onChange={(e) => setNotifyPatients(e.target.checked)} />
              Notify Patients
            </label>
          </div>
          <div className="app-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving || !doctorId}>
              {saving ? "Saving…" : action === "cancel" ? "Save & Cancel Appointments" : "Save & Reschedule Appointments"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Modal: Reschedule Appointment
|--------------------------------------------------------------------------
| remainingCount > 0 means this is part of a queue triggered by a leave
| block — the footer shows how many more are left after this one.
|--------------------------------------------------------------------------
*/

function RescheduleModal({ appointment, remainingCount = 0, saving, onClose, onSubmit }) {
  const [newDate, setNewDate] = useState(appointment.date);
  const [newTime, setNewTime] = useState(appointment.time);
  const [reason, setReason] = useState("");

  const submit = (e) => {
    e.preventDefault();
    onSubmit(appointment, newDate, newTime, reason.slice(0, 200));
  };

  return (
    <div className="app-modal-overlay" onClick={onClose}>
      <div className="app-modal app-modal-sm" onClick={(e) => e.stopPropagation()}>
        <form onSubmit={submit}>
          <div className="app-modal-header">
            <h2>Reschedule Appointment</h2>
            <button type="button" className="btn-icon" onClick={onClose}>✕</button>
          </div>
          <div className="app-modal-body">
            {remainingCount > 0 && (
              <div className="hh-panel-hint" style={{ marginBottom: 12 }}>
                {remainingCount} more appointment{remainingCount !== 1 ? "s" : ""} will need a new slot after this one.
              </div>
            )}

            <div className="ads-reschedule-patient">
              <span className="ads-avatar">{appointment.patientName?.[0] || "P"}</span>
              <div>
                <div className="ads-doc-name">{appointment.patientName}</div>
                <div className="ads-doc-role">MRN: {appointment.mrn || "—"}</div>
              </div>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Current Slot</label>
              <div className="ads-readonly">{appointment.date}{appointment.time ? `, ${formatSlotLabel(timeToMinutes(appointment.time))}` : ""}</div>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>New Slot</label>
              <div className="app-form-grid">
                <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
                <input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
              </div>
            </div>

            <div className="field">
              <label>Reason (optional)</label>
              <textarea rows={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Doctor unavailable at this time." />
              <div className="hh-panel-charcount">{reason.length}/200</div>
            </div>
          </div>
          <div className="app-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : remainingCount > 0 ? "Save & Next" : "Reschedule"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Modal: Add Appointment
|--------------------------------------------------------------------------
*/

function AddAppointmentModal({ doctors, defaultDoctorId, saving, onClose, onSubmit }) {
  const [doctorId, setDoctorId] = useState(defaultDoctorId || doctors[0]?.doctorId || "");
  const [patientName, setPatientName] = useState("");
  const [mrn, setMrn] = useState("");
  const [date, setDate] = useState(toISODate(new Date()));
  const [time, setTime] = useState("10:00");
  const [type, setType] = useState("in-person");
  const [reason, setReason] = useState("");

  const submit = (e) => {
    e.preventDefault();
    onSubmit({ doctorId, patientName, mrn, date, time, type, reason });
  };

  return (
    <div className="app-modal-overlay" onClick={onClose}>
      <div className="app-modal app-modal-sm" onClick={(e) => e.stopPropagation()}>
        <form onSubmit={submit}>
          <div className="app-modal-header">
            <h2>Add Appointment</h2>
            <button type="button" className="btn-icon" onClick={onClose}>✕</button>
          </div>
          <div className="app-modal-body">
            <div className="field" style={{ marginBottom: 14 }}>
              <label>Doctor</label>
              <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                {doctors.map((d) => (
                  <option key={d.doctorId} value={d.doctorId}>Dr. {d.firstName} {d.lastName}</option>
                ))}
              </select>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Patient Name<span className="required">*</span></label>
              <input value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="e.g. R. Kumar" required />
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>MRN (optional)</label>
              <input value={mrn} onChange={(e) => setMrn(e.target.value)} placeholder="e.g. MRN-000123" />
            </div>

            <div className="app-form-grid" style={{ marginBottom: 14 }}>
              <div className="field">
                <label>Date</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="field">
                <label>Time</label>
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Consultation Type</label>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="in-person">In-person</option>
                <option value="online">Online</option>
              </select>
            </div>

            <div className="field">
              <label>Reason (optional)</label>
              <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          </div>
          <div className="app-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving || !patientName}>{saving ? "Saving…" : "Add Appointment"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}