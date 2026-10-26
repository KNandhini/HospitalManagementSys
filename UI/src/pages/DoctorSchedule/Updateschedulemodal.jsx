import { useMemo, useState } from "react";
import "../../styles.css";
/*
|--------------------------------------------------------------------------
| Update Schedule — change ONE date (popup)
|--------------------------------------------------------------------------
| Fields: Doctor, Date, Change type, Start time, End time, Reason.
|
| Change type
|   "Not available"  start–end is the time the doctor is NOT available
|                    -> saved as a block (LateArrival / Leave)
|   "Extra hours"    start–end is extra time the doctor WILL work, outside
|                    the normal hours -> saved as ExtraHours / ExtraDay
|
| Props: doctors, defaultDoctorId, configRowsByDoctor (normalized rows:
|        dayNum, timeFrom, timeTo, slotMinutes, allowBooking),
|        saving, submitError, onClose, onSubmit
| onSubmit({ doctorId, date, reason, blocks, extra })
|--------------------------------------------------------------------------
*/

const pad = (n) => String(n).padStart(2, "0");

const toMinutes = (t) => {
  if (!t) return null;
  const [h, m] = String(t).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const toTimeSpan = (mins) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}:00`;

const label = (mins) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};

// normal hours of this doctor on this date (1 = Mon ... 7 = Sun)
function normalHours(rows, date) {
  if (!date) return null;
  const js = new Date(`${date}T00:00:00`).getDay();
  const dayNum = js === 0 ? 7 : js;
  const cfg = (rows || []).find(
    (c) => c.dayNum === dayNum && c.allowBooking && c.timeFrom && c.timeTo
  );
  return cfg
    ? { from: toMinutes(cfg.timeFrom), to: toMinutes(cfg.timeTo), slot: cfg.slotMinutes || 30 }
    : null;
}

/*
| Returns { error } or { blocks, extras, entryType, slot, remaining }
*/
function planChange(mode, cfg, start, end) {
  if (mode === "off") {
    if (!cfg) return { error: "The doctor has no normal hours on this day, so there is nothing to block." };

    const from = Math.max(start, cfg.from);
    const to = Math.min(end, cfg.to);
    if (to <= from) return { error: "That time is outside the doctor's normal hours." };

    const remaining = [];
    if (from > cfg.from) remaining.push({ from: cfg.from, to: from });
    if (to < cfg.to) remaining.push({ from: to, to: cfg.to });

    return {
      blocks: [{ blockType: from <= cfg.from ? "LateArrival" : "Leave", from, to }],
      extras: [],
      entryType: null,
      slot: cfg.slot,
      remaining,
    };
  }

  // mode === "extra"
  if (!cfg) {
    return { blocks: [], extras: [{ from: start, to: end }], entryType: "ExtraDay", slot: 30, remaining: [] };
  }

  const extras = [];
  if (start < cfg.from) extras.push({ from: start, to: Math.min(end, cfg.from) });
  if (end > cfg.to) extras.push({ from: Math.max(start, cfg.to), to: end });
  const real = extras.filter((x) => x.to > x.from);

  if (!real.length) return { error: "That time is inside the normal hours. Use “Not available” to block time instead." };

  return { blocks: [], extras: real, entryType: "ExtraHours", slot: cfg.slot, remaining: [] };
}

export default function UpdateScheduleModal({
  doctors,
  defaultDoctorId,
  configRowsByDoctor = {},
  saving = false,
  submitError = "",
  onClose,
  onSubmit,
}) {
  const [doctorId, setDoctorId] = useState(defaultDoctorId || "");
  const [mode, setMode] = useState("off"); // "off" | "extra"
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState({});

  const cfg = useMemo(
    () => normalHours(configRowsByDoctor[doctorId], date),
    [configRowsByDoctor, doctorId, date]
  );

  const s = toMinutes(startTime);
  const e = toMinutes(endTime);
  const validWindow = s !== null && e !== null && e > s;

  const plan = useMemo(
    () => (validWindow ? planChange(mode, cfg, s, e) : null),
    [mode, cfg, s, e, validWindow]
  );

  const clear = (f) => errors[f] && setErrors((er) => ({ ...er, [f]: undefined }));

  const validate = () => {
    const next = {};
    if (!doctorId) next.doctor = "Select a doctor";
    if (!date) next.date = "Select a date";
    if (!startTime) next.startTime = "Start time is required";
    if (!endTime) next.endTime = "End time is required";
    if (s !== null && e !== null && e <= s) next.endTime = "Must be later than the start time";
    if (plan && plan.error) next.endTime = plan.error;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = (ev) => {
    ev.preventDefault();
    if (saving || !validate()) return;

    onSubmit({
      doctorId,
      date,
      reason: reason.trim(),
      blocks: plan.blocks.map((b) => ({
        blockType: b.blockType,
        timeFrom: toTimeSpan(b.from),
        timeTo: toTimeSpan(b.to),
      })),
      extra: plan.extras.length
        ? {
            entryType: plan.entryType,
            sessions: plan.extras.map((x) => ({
              startTime: toTimeSpan(x.from),
              endTime: toTimeSpan(x.to),
              slotMinutes: plan.slot,
              allowBooking: true,
            })),
          }
        : null,
    });
  };

  const showPlan = plan && !plan.error;

  return (
    <div className="app-modal-overlay" onMouseDown={onClose}>
      <div
        className="app-modal app-modal-sm"
        onMouseDown={(ev) => ev.stopPropagation()}
        style={{ maxWidth: 520 }}
      >
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
          <div className="app-modal-header">
            <h2>Update schedule</h2>
            <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>

          <div className="app-modal-body">
            <div className="field" style={{ marginBottom: 14 }}>
              <label>Doctor<span className="required">*</span></label>
              <select
                value={doctorId}
                onChange={(ev) => { setDoctorId(ev.target.value); clear("doctor"); }}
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

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Date<span className="required">*</span></label>
              <input
                type="date"
                value={date}
                onChange={(ev) => { setDate(ev.target.value); clear("date"); }}
                className={errors.date ? "has-error" : ""}
              />
              {errors.date && <span className="error-text">{errors.date}</span>}
              {doctorId && date && (
                <span className="av-summary-note" style={{ marginTop: 4 }}>
                  {cfg
                    ? `Normal hours: ${label(cfg.from)} – ${label(cfg.to)}`
                    : "No normal hours on this weekday"}
                </span>
              )}
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>What changed?</label>
              <div className="app-day-picker">
                <button
                  type="button"
                  className={`app-day-chip ${mode === "off" ? "selected" : ""}`}
                  onClick={() => { setMode("off"); clear("endTime"); }}
                >
                  Not available
                </button>
                <button
                  type="button"
                  className={`app-day-chip ${mode === "extra" ? "selected" : ""}`}
                  onClick={() => { setMode("extra"); clear("endTime"); }}
                >
                  Extra hours
                </button>
              </div>
            </div>

            <div className="app-form-grid" style={{ marginBottom: 14 }}>
              <div className="field">
                <label>
                  {mode === "off" ? "Not available from" : "Extra hours from"}
                  <span className="required">*</span>
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(ev) => { setStartTime(ev.target.value); clear("startTime"); clear("endTime"); }}
                  className={errors.startTime ? "has-error" : ""}
                />
                {errors.startTime && <span className="error-text">{errors.startTime}</span>}
              </div>
              <div className="field">
                <label>
                  {mode === "off" ? "Not available until" : "Extra hours until"}
                  <span className="required">*</span>
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(ev) => { setEndTime(ev.target.value); clear("endTime"); }}
                  className={errors.endTime ? "has-error" : ""}
                />
                {errors.endTime && <span className="error-text">{errors.endTime}</span>}
              </div>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label>Reason</label>
              <textarea
                rows={2}
                maxLength={200}
                value={reason}
                onChange={(ev) => setReason(ev.target.value)}
                placeholder={
                  mode === "off" ? "e.g. Doctor is not available for one hour" : "e.g. Extra clinic session"
                }
              />
              <div className="hh-panel-charcount">{reason.length}/200</div>
            </div>

            {/* What will happen */}
            {showPlan && (
              <div className="hh-panel-summary">
                <div className="hh-panel-summary-row">
                  <strong>On {date} the doctor will be:</strong>
                </div>

                {plan.blocks.map((b, i) => (
                  <div className="hh-panel-summary-row" key={`b${i}`}>
                    <span>{b.blockType === "LateArrival" ? "Not available (late arrival)" : "Not available"}</span>
                    <span>{label(b.from)} – {label(b.to)}</span>
                  </div>
                ))}

                {plan.remaining.map((r, i) => (
                  <div className="hh-panel-summary-row" key={`r${i}`}>
                    <span>Available</span>
                    <span className="hh-panel-summary-strong">{label(r.from)} – {label(r.to)}</span>
                  </div>
                ))}

                {plan.extras.map((x, i) => (
                  <div className="hh-panel-summary-row" key={`x${i}`}>
                    <span>{plan.entryType === "ExtraDay" ? "Extra day" : "Extra hours"}</span>
                    <span className="hh-panel-summary-strong">{label(x.from)} – {label(x.to)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {submitError && (
            <div className="error-text av-block-error" role="alert" style={{ padding: "8px 20px" }}>
              {submitError}
            </div>
          )}

          <div className="app-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Update schedule"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}