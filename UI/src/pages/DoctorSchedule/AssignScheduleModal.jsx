import { useEffect, useMemo, useState } from "react";
import { getDoctorConfiguration } from "../../api/doctorscheduleApi";
import "../../styles.css";
/*
|--------------------------------------------------------------------------
| Assign Schedule / Add Availability — centered popup
|--------------------------------------------------------------------------
| Props: doctors, defaultDoctorId, saving, onClose, onSubmit
| onSubmit({ doctorId, sessions }) -> parent calls saveDoctorConfiguration
| sessions = one object per weekday (Mon=1 ... Sun=7), full weekly config.
| No hardcoded defaults: every field starts empty and must be filled in.
|--------------------------------------------------------------------------
*/

const DAYS = [
  { key: "Mon", label: "Monday" },
  { key: "Tue", label: "Tuesday" },
  { key: "Wed", label: "Wednesday" },
  { key: "Thu", label: "Thursday" },
  { key: "Fri", label: "Friday" },
  { key: "Sat", label: "Saturday" },
  { key: "Sun", label: "Sunday" },
];

let breakSeq = 0;
const newBreakId = () => `brk_${Date.now()}_${breakSeq++}`;

const DAY_NUMBER = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
const NUMBER_DAY = Object.fromEntries(
  Object.entries(DAY_NUMBER).map(([k, v]) => [v, k])
);
const LONG_DAY = {
  Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu",
  Friday: "Fri", Saturday: "Sat", Sunday: "Sun",
};

const hhmm = (v) => (v ? String(v).slice(0, 5) : "");

// Accepts camelCase / PascalCase, day as 1-7 or "Mon" / "Monday"
const normalizeSession = (r) => {
  const rawDay = r.dayOfWeek ?? r.DayOfWeek;
  const dayKey =
    NUMBER_DAY[Number(rawDay)] || LONG_DAY[rawDay] || String(rawDay || "");
  return {
    dayKey,
    start: hhmm(r.startTime ?? r.StartTime),
    end: hhmm(r.endTime ?? r.EndTime),
    slot: Number(r.slotMinutes ?? r.SlotMinutes) || 0,
    allow: r.allowBooking ?? r.AllowBooking ?? true,
    breaks: (r.breaks ?? r.Breaks ?? []).map((b) => ({
      from: hhmm(b.startTime ?? b.StartTime ?? b.from),
      to: hhmm(b.endTime ?? b.EndTime ?? b.to),
    })),
  };
};

/* ---------- helpers ---------- */

const pad = (n) => String(n).padStart(2, "0");

const toMinutes = (t) => {
  if (!t) return null;
  const [h, m] = String(t).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const formatTime = (t) => {
  const mins = toMinutes(t);
  if (mins === null) return "—";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};

const formatHours = (start, end) => {
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s === null || e === null || e <= s) return "—";
  const total = e - s;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h${m ? ` ${m}m` : ""}`;
};

// Slots on a fixed grid from start time, every `duration` minutes.
// A slot is blocked when it overlaps any break on that day.
const calcDaySlots = (start, end, duration, dayBreaks) => {
  const st = toMinutes(start);
  const en = toMinutes(end);
  const d = Number(duration);
  if (st === null || en === null || !d || en <= st) {
    return { total: 0, blocked: 0, available: 0 };
  }
  const ranges = dayBreaks
    .map((b) => [toMinutes(b.from), toMinutes(b.to)])
    .filter(([f, t]) => f !== null && t !== null && t > f);

  const total = Math.floor((en - st) / d);
  let blocked = 0;
  for (let i = 0; i < total; i += 1) {
    const a = st + i * d;
    const b = a + d;
    if (ranges.some(([f, t]) => a < t && b > f)) blocked += 1;
  }
  return { total, blocked, available: total - blocked };
};

/* ---------- component ---------- */

export default function AssignScheduleModal({
  doctors,
  defaultDoctorId,
  saving = false,
  onClose,
  onSubmit,
}) {
  const [doctorId, setDoctorId] = useState(defaultDoctorId || "");
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [sessions, setSessions] = useState([]); // saved weekly config (normalized)
  const [loadingConfig, setLoadingConfig] = useState(false);

  const [allowBooking, setAllowBooking] = useState(true);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [slotMinutes, setSlotMinutes] = useState("");
  const [availableDays, setAvailableDays] = useState([]);
  const [breaks, setBreaks] = useState([]);
  const [errors, setErrors] = useState({});

  const isEditing = selectedGroupId !== null;

  // Load the saved weekly configuration whenever the doctor changes
  useEffect(() => {
    if (!doctorId) {
      setSessions([]);
      return undefined;
    }
    let cancelled = false;
    setLoadingConfig(true);
    getDoctorConfiguration(doctorId)
      .then((res) => {
        if (cancelled) return;
        const raw = Array.isArray(res.data) ? res.data : res.data?.sessions || [];
        setSessions(raw.map(normalizeSession));
      })
      .catch(() => {
        if (!cancelled) setSessions([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingConfig(false);
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId]);

  // Weekdays with identical hours / slot are shown as one "existing availability"
  const groups = useMemo(() => {
    const map = new Map();
    sessions.forEach((x) => {
      const id = `${x.start}|${x.end}|${x.slot}|${x.allow}`;
      if (!map.has(id)) {
        map.set(id, {
          id, start: x.start, end: x.end, slot: x.slot, allow: x.allow,
          days: [], breaks: [],
        });
      }
      const g = map.get(id);
      g.days.push(x.dayKey);
      x.breaks.forEach((br) => g.breaks.push({ day: x.dayKey, ...br }));
    });
    return Array.from(map.values());
  }, [sessions]);

  /* ----- form resets / loading ----- */

  const resetToNew = () => {
    setSelectedGroupId(null);
    setAllowBooking(true);
    setStartTime("");
    setEndTime("");
    setSlotMinutes("");
    setAvailableDays([]);
    setBreaks([]);
    setErrors({});
  };

  const selectGroup = (g) => {
    setSelectedGroupId(g.id);
    setAllowBooking(g.allow);
    setStartTime(g.start);
    setEndTime(g.end);
    setSlotMinutes(g.slot ? String(g.slot) : "");
    setAvailableDays(DAYS.map((d) => d.key).filter((k) => g.days.includes(k)));
    setBreaks(g.breaks.map((b) => ({ ...b, id: newBreakId() })));
    setErrors({});
  };

  const changeDoctor = (id) => {
    setDoctorId(id);
    resetToNew();
  };

  const toggleDay = (day) => {
    const selected = availableDays.includes(day);
    setAvailableDays(
      selected
        ? availableDays.filter((d) => d !== day)
        : DAYS.map((d) => d.key).filter((d) => d === day || availableDays.includes(d))
    );
    // breaks only exist for available days
    if (selected) setBreaks((bs) => bs.filter((b) => b.day !== day));
    if (errors.availableDays) setErrors((er) => ({ ...er, availableDays: undefined }));
  };

  const addBreak = (day) =>
    setBreaks((bs) => [...bs, { id: newBreakId(), day, from: "", to: "" }]);

  const updateBreak = (id, field, value) => {
    setBreaks((bs) => bs.map((b) => (b.id === id ? { ...b, [field]: value } : b)));
    if (errors[id]) setErrors((er) => ({ ...er, [id]: undefined }));
  };

  const removeBreak = (id) => setBreaks((bs) => bs.filter((b) => b.id !== id));

  const clearError = (field) => {
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
  };

  /* ----- derived numbers ----- */

  const dayStats = useMemo(
    () =>
      DAYS.filter((d) => availableDays.includes(d.key)).map((d) => ({
        ...d,
        ...calcDaySlots(
          startTime,
          endTime,
          slotMinutes,
          breaks.filter((b) => b.day === d.key)
        ),
      })),
    [availableDays, startTime, endTime, slotMinutes, breaks]
  );

  const weeklyTotal = dayStats.reduce((sum, d) => sum + d.total, 0);
  const weeklyBlocked = dayStats.reduce((sum, d) => sum + d.blocked, 0);
  const weeklyAvailable = weeklyTotal - weeklyBlocked;

  /* ----- validation + submit ----- */

  const validate = () => {
    const next = {};
    const s = toMinutes(startTime);
    const e = toMinutes(endTime);
    const dur = Number(slotMinutes);

    if (!doctorId) next.doctor = "Select a doctor";

    if (!startTime) next.startTime = "Start time is required";
    if (!endTime) next.endTime = "End time is required";

    if (!slotMinutes || !(dur > 0)) {
      next.slotMinutes = "Enter slot duration in minutes";
    }

    if (s !== null && e !== null && e <= s) {
      next.endTime = "Must be later than the start time";
    } else if (s !== null && e !== null && dur > 0 && e - s < dur) {
      next.endTime = "Working hours are shorter than one slot";
    }

    if (availableDays.length === 0) {
      next.availableDays = "Select at least one available day";
    }

    breaks.forEach((b) => {
      const bs = toMinutes(b.from);
      const be = toMinutes(b.to);
      if (bs === null || be === null) {
        next[b.id] = "Enter start and end time";
      } else if (be <= bs) {
        next[b.id] = "End must be later than start";
      } else if (s !== null && e !== null && (bs < s || be > e)) {
        next[b.id] = "Break must fall within working hours";
      } else {
        const overlap = breaks.some((o) => {
          if (o.id === b.id || o.day !== b.day) return false;
          const os = toMinutes(o.from);
          const oe = toMinutes(o.to);
          return os !== null && oe !== null && bs < oe && be > os;
        });
        if (overlap) next[b.id] = "Overlaps another break on this day";
      }
    });

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = (e) => {
    e.preventDefault();
    if (saving || !validate()) return;

    // Sessions for the form being saved: one per selected weekday
    const fresh = availableDays.map((day) => ({
      dayOfWeek: DAY_NUMBER[day],
      startTime,
      endTime,
      slotMinutes: Number(slotMinutes),
      allowBooking,
      breaks: breaks
        .filter((b) => b.day === day)
        .map((b) => ({ startTime: b.from, endTime: b.to })),
    }));

    // Keep every other saved weekday untouched (PUT replaces the whole config)
    const editedGroup = groups.find((g) => g.id === selectedGroupId);
    const kept = sessions
      .filter(
        (x) =>
          !availableDays.includes(x.dayKey) &&
          !(editedGroup && editedGroup.days.includes(x.dayKey))
      )
      .map((x) => ({
        dayOfWeek: DAY_NUMBER[x.dayKey],
        startTime: x.start,
        endTime: x.end,
        slotMinutes: x.slot,
        allowBooking: x.allow,
        breaks: x.breaks.map((b) => ({ startTime: b.from, endTime: b.to })),
      }));

    onSubmit({
      doctorId,
      sessions: [...kept, ...fresh].sort((a, b) => a.dayOfWeek - b.dayOfWeek),
    });
  };

  const selectedDoctor = doctors.find(
    (d) => String(d.doctorId) === String(doctorId)
  );

  /* ----- render (centered popup) ----- */

  return (
    <div className="app-modal-overlay" onMouseDown={onClose}>
      <div
        className="app-modal"
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          width: "min(760px, 94vw)",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* HEADER */}
        <div className="app-modal-header">
          <div>
            <h2>{isEditing ? "Update schedule" : "Assign schedule"}</h2>
            {selectedDoctor && (
              <div className="av-subtitle">
                Dr. {selectedDoctor.firstName} {selectedDoctor.lastName}
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <form
          onSubmit={submit}
          style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}
        >
          <div className="app-modal-body" style={{ overflowY: "auto", flex: 1 }}>
            {/* DOCTOR + EXISTING */}
            <div className="app-section">
              <div className="field">
                <label>
                  Doctor<span className="required">*</span>
                </label>
                <select
                  value={doctorId}
                  onChange={(e) => changeDoctor(e.target.value)}
                  className={errors.doctor ? "has-error" : ""}
                >
                  <option value="">Select doctor</option>
                  {doctors.map((d) => (
                    <option key={d.doctorId} value={d.doctorId}>
                      Dr. {d.firstName} {d.lastName}
                    </option>
                  ))}
                </select>
                {errors.doctor && <span className="error-text">{errors.doctor}</span>}
              </div>

              {(groups.length > 0 || loadingConfig) && (
                <>
                  <div className="app-section-title" style={{ marginTop: 14 }}>
                    Existing availability
                  </div>
                  <div className="app-day-picker" style={{ flexWrap: "wrap" }}>
                    {loadingConfig && (
                      <span className="av-summary-note">Loading saved schedule…</span>
                    )}
                    {groups.map((g) => (
                      <button
                        type="button"
                        key={g.id}
                        className={`app-day-chip ${selectedGroupId === g.id ? "selected" : ""}`}
                        style={{ width: "auto", padding: "6px 12px" }}
                        onClick={() => selectGroup(g)}
                      >
                        {g.days.join(", ")} · {formatTime(g.start)}–{formatTime(g.end)}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className={`app-day-chip ${!isEditing ? "selected" : ""}`}
                    style={{ width: "auto", padding: "6px 12px", marginTop: 8 }}
                    onClick={resetToNew}
                  >
                    + Add new availability
                  </button>
                </>
              )}
            </div>

            {/* BOOKING TOGGLE */}
            <div className="app-section">
              <div className="av-toggle-card">
                <div>
                  <div className="av-toggle-title">Allow booking</div>
                  <div className="av-toggle-hint">
                    Turn off to stop patients from booking this doctor.
                  </div>
                </div>
                <label className="av-switch">
                  <input
                    type="checkbox"
                    checked={allowBooking}
                    onChange={(e) => setAllowBooking(e.target.checked)}
                  />
                  <span className="av-switch-track" />
                </label>
              </div>
            </div>

            <fieldset className="av-fieldset" disabled={!allowBooking}>
              {/* WORKING HOURS */}
              <div className="app-section">
                <div className="app-section-title">Working hours</div>
                <div className="app-form-grid">
                  <div className="field">
                    <label>
                      Daily start time<span className="required">*</span>
                    </label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => {
                        setStartTime(e.target.value);
                        clearError("startTime");
                      }}
                      className={errors.startTime ? "has-error" : ""}
                    />
                    {errors.startTime && (
                      <span className="error-text">{errors.startTime}</span>
                    )}
                  </div>
                  <div className="field">
                    <label>
                      Daily end time<span className="required">*</span>
                    </label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => {
                        setEndTime(e.target.value);
                        clearError("endTime");
                      }}
                      className={errors.endTime ? "has-error" : ""}
                    />
                    {errors.endTime && (
                      <span className="error-text">{errors.endTime}</span>
                    )}
                  </div>
                  <div className="field">
                    <label>
                      Duration of each slot (minutes)
                      <span className="required">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={3}
                      placeholder="e.g. 10"
                      value={slotMinutes}
                      onChange={(e) => {
                        setSlotMinutes(e.target.value.replace(/\D/g, ""));
                        clearError("slotMinutes");
                      }}
                      className={errors.slotMinutes ? "has-error" : ""}
                    />
                    {errors.slotMinutes && (
                      <span className="error-text">{errors.slotMinutes}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* DAYS AVAILABLE */}
              <div className="app-section">
                <div className="app-section-title">Days available</div>
                <div className="app-day-picker">
                  {DAYS.map((d) => (
                    <button
                      type="button"
                      key={d.key}
                      onClick={() => toggleDay(d.key)}
                      className={`app-day-chip ${
                        availableDays.includes(d.key) ? "selected" : ""
                      }`}
                    >
                      {d.key}
                    </button>
                  ))}
                </div>
                {errors.availableDays && (
                  <span className="error-text av-block-error">{errors.availableDays}</span>
                )}
              </div>

              {/* BREAKS */}
              <div className="app-section">
                <div className="app-section-title">Breaks &amp; time unavailable</div>

                {availableDays.length === 0 ? (
                  <div className="av-empty">Select an available day to add breaks.</div>
                ) : (
                  <div className="av-break-groups">
                    {DAYS.filter((d) => availableDays.includes(d.key)).map((d) => {
                      const dayBreaks = breaks.filter((b) => b.day === d.key);
                      return (
                        <div className="av-break-group" key={d.key}>
                          <div className="av-break-group-head">
                            <div className="av-break-day">
                              {d.label}
                              <span className="av-break-count">
                                {dayBreaks.length === 0
                                  ? "No breaks"
                                  : `${dayBreaks.length} break${dayBreaks.length > 1 ? "s" : ""}`}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="av-add-break"
                              onClick={() => addBreak(d.key)}
                            >
                              + Add break
                            </button>
                          </div>

                          {dayBreaks.map((b) => (
                            <div key={b.id}>
                              <div className="av-break-row">
                                <div className="field">
                                  <label>Start time</label>
                                  <input
                                    type="time"
                                    value={b.from}
                                    onChange={(e) => updateBreak(b.id, "from", e.target.value)}
                                    className={errors[b.id] ? "has-error" : ""}
                                  />
                                </div>
                                <div className="field">
                                  <label>End time</label>
                                  <input
                                    type="time"
                                    value={b.to}
                                    onChange={(e) => updateBreak(b.id, "to", e.target.value)}
                                    className={errors[b.id] ? "has-error" : ""}
                                  />
                                </div>
                                <button
                                  type="button"
                                  className="av-remove-break"
                                  onClick={() => removeBreak(b.id)}
                                  aria-label={`Remove ${d.label} break`}
                                >
                                  🗑
                                </button>
                              </div>
                              {errors[b.id] && (
                                <span className="error-text av-block-error">{errors[b.id]}</span>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </fieldset>

            {/* SUMMARY */}
            <div className="app-section">
              <div className="app-section-title">Available slots</div>
              <div className="av-summary">
                <div className="av-summary-item">
                  <div className="av-summary-value">{formatHours(startTime, endTime)}</div>
                  <div className="av-summary-label">Working hours / day</div>
                </div>
                <div className="av-summary-item">
                  <div className="av-summary-value">{weeklyBlocked}</div>
                  <div className="av-summary-label">Slots blocked by breaks</div>
                </div>
                <div className="av-summary-item av-summary-strong">
                  <div className="av-summary-value">{allowBooking ? weeklyAvailable : 0}</div>
                  <div className="av-summary-label">
                    Available slots / week ({dayStats.length} day
                    {dayStats.length !== 1 ? "s" : ""})
                  </div>
                </div>
              </div>

              {allowBooking && dayStats.length > 0 && weeklyTotal > 0 && (
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                  {dayStats.map((d) => (
                    <div
                      key={d.key}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 10,
                        fontSize: 13,
                        padding: "8px 12px",
                        background: "var(--color-surface-alt)",
                        border: "1px solid var(--color-border)",
                        borderRadius: "var(--radius-sm)",
                      }}
                    >
                      <strong>{d.label}</strong>
                      <span style={{ color: "var(--color-text-secondary)" }}>
                        {d.total} slots − {d.blocked} break ={" "}
                        <strong style={{ color: "var(--color-primary)" }}>
                          {d.available} available
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="av-summary-note">
                Slots start at the daily start time and repeat every slot duration until
                the end time. Any slot that overlaps a break is not counted as available.
              </div>
            </div>
          </div>

          {/* FOOTER */}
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
                ? isEditing
                  ? "Updating…"
                  : "Saving…"
                : isEditing
                ? "Update schedule"
                : "Assign schedule"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}