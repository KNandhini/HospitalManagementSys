/*
|--------------------------------------------------------------------------
| Converters between the popup and the API
|--------------------------------------------------------------------------
| Popup "block":  days + one start/end time + slot length + one break per day
| API "session":  one row per weekday, with the break in
|                 breakStartTime / breakEndTime
|
| blockToSessions  popup -> API   (used when saving)
| sessionsToBlocks API -> popup   (used when loading)
|--------------------------------------------------------------------------
*/

const DAY_NUM = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
const DAY_KEY = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun" };

const pad = (n) => String(n).padStart(2, "0");

const toMinutes = (t) => {
  if (!t) return null;
  const [h, m] = String(t).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

// "09:00" -> "09:00:00" (the API reads times as hh:mm:ss)
const toTimeString = (t) => {
  const mins = toMinutes(t);
  return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}:00`;
};

// "09:00:00" -> "09:00" (what the popup's time inputs use)
const toHHmm = (t) => (t ? String(t).slice(0, 5) : null);

/* ---------- popup -> API ---------- */

// One block (days + hours + break per day) -> one session per selected weekday.
export const blockToSessions = (block) =>
  (block.availableDays || []).map((day) => {
    const brk = (block.breaks || []).find((b) => b.day === day && b.from && b.to);

    return {
      dayOfWeek: DAY_NUM[day],
      startTime: toTimeString(block.timeFrom),
      endTime: toTimeString(block.timeTo),
      slotMinutes: Number(block.slotDurationMinutes),
      breakStartTime: brk ? toTimeString(brk.from) : null,
      breakEndTime: brk ? toTimeString(brk.to) : null,
      allowBooking: block.allowBooking ?? true,
    };
  });

/* ---------- API -> popup ---------- */

// Rows from GET .../configuration -> list of blocks for the popup.
// Weekdays with identical hours, slot length and break are grouped into one block.
export const sessionsToBlocks = (rows) => {
  const groups = {};

  (rows || []).forEach((r) => {
    const key = JSON.stringify([
      toHHmm(r.startTime),
      toHHmm(r.endTime),
      r.slotMinutes,
      r.allowBooking,
      toHHmm(r.breakStartTime),
      toHHmm(r.breakEndTime),
    ]);

    if (!groups[key]) {
      groups[key] = {
        scheduleId: key, // the template has no id per block, so the group key identifies it
        status: "Active",
        timeFrom: toHHmm(r.startTime),
        timeTo: toHHmm(r.endTime),
        slotDurationMinutes: r.slotMinutes,
        allowBooking: r.allowBooking,
        availableDays: [],
        breaks: [],
      };
    }

    const day = DAY_KEY[r.dayOfWeek];
    groups[key].availableDays.push(day);
    if (r.breakStartTime && r.breakEndTime) {
      groups[key].breaks.push({
        day,
        from: toHHmm(r.breakStartTime),
        to: toHHmm(r.breakEndTime),
      });
    }
  });

  return Object.values(groups);
};