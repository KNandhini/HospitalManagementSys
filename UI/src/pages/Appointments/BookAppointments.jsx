import { useCallback, useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";

import { searchBookingPatients, bookAppointment } from "../../api/appointmentApi";
import { getErrorMessage } from "../../utils/getErrorMessage";

/*
|--------------------------------------------------------------------------
| Book Appointment popup
|--------------------------------------------------------------------------
| Opened from the My Schedule grid when an Available slot is clicked.
| Props:
|   doctor   { doctorId, firstName, lastName, specialization }
|   slot     { date: "2026-10-07", startMin, endMin }
|   onClose  () => void
|   onBooked () => void      called after a successful booking (reload the grid)
|--------------------------------------------------------------------------
*/

const MIN_SEARCH_LENGTH = 3;

const pad = (n) => String(n).padStart(2, "0");

function formatTimeLabel(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
}

const toHHmm = (mins) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;

function formatLongDate(iso) {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function ageFromDob(dob) {
  if (!dob) return "";
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 0 ? `${age} yrs` : "";
}

function normalizePatient(p) {
  const full = p.fullName ?? p.FullName ?? p.patientName ?? p.PatientName ?? p.name ?? p.Name ?? "";
  const [firstFromFull = "", ...restFromFull] = String(full).trim().split(/\s+/).filter(Boolean);

  return {
    patientId: p.patientId ?? p.PatientId ?? p.id ?? p.Id,
    firstName: p.firstName ?? p.FirstName ?? firstFromFull,
    lastName: p.lastName ?? p.LastName ?? restFromFull.join(" "),
    mobileNumber:
      p.mobileNumber ?? p.MobileNumber ?? p.phoneNumber ?? p.PhoneNumber ?? p.phone ?? p.Phone ?? p.mobile ?? "",
    mrn: p.mrn ?? p.MRN ?? p.Mrn ?? "",
    gender: p.gender ?? p.Gender ?? "",
    dateOfBirth: p.dateOfBirth ?? p.DateOfBirth ?? "",
  };
}

export default function BookAppointmentModal({ doctor, slot, onClose, onBooked }) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [booking, setBooking] = useState(false);
  const [bookError, setBookError] = useState("");

  // only the newest search is allowed to update the screen
  const requestId = useRef(0);

  const doSearch = useCallback(async (value) => {
    const id = ++requestId.current;
    setSearching(true);
    setSearchError("");

    try {
      const res = await searchBookingPatients(value);
      if (id !== requestId.current) return;

      const raw = Array.isArray(res?.data) ? res.data : res?.data?.items || [];
      setResults(raw.map(normalizePatient));
      setSearched(true);
    } catch (err) {
      if (id !== requestId.current) return;
      setResults([]);
      setSearched(true);
      setSearchError(getErrorMessage(err));
    } finally {
      if (id === requestId.current) setSearching(false);
    }
  }, []);

  // search shortly after the user stops typing
  useEffect(() => {
    const value = term.trim();

    if (value.length < MIN_SEARCH_LENGTH) {
      requestId.current += 1; // drop any search still in flight
      setResults([]);
      setSelected(null);
      setSearched(false);
      setSearching(false);
      setSearchError("");
      return undefined;
    }

    const timer = setTimeout(() => doSearch(value), 400);
    return () => clearTimeout(timer);
  }, [term, doSearch]);

  // Esc closes the popup (not while a booking is being saved)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !booking) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [booking, onClose]);

  const doctorName = `Dr. ${doctor.firstName} ${doctor.lastName}`.trim();
  const dateLabel = formatLongDate(slot.date);
  const timeLabel = `${formatTimeLabel(slot.startMin)} – ${formatTimeLabel(slot.endMin ?? slot.startMin)}`;

  const typed = term.trim();
  const tooShort = typed.length < MIN_SEARCH_LENGTH;

  const submit = async () => {
    if (!selected || booking) return;

    const name = `${selected.firstName} ${selected.lastName}`.trim();
    setBooking(true);
    setBookError("");

    try {
      await bookAppointment({
        doctorId: doctor.doctorId,
        patientId: selected.patientId,
        // CreateAppointmentDto reads appointmentDate (date and time together)
        appointmentDate: `${slot.date}T${toHHmm(slot.startMin)}:00`,
        appointmentTime: `${toHHmm(slot.startMin)}:00`,
        reason: reason.trim(),
      });

      onBooked?.(); // reload appointments so the slot turns Booked
      onClose();

      Swal.fire({
        icon: "success",
        title: "Appointment booked",
        text: `${name} is booked with ${doctorName} on ${dateLabel}, ${formatTimeLabel(slot.startMin)}.`,
        confirmButtonColor: "var(--color-primary)",
        timer: 2200,
        timerProgressBar: true,
      });
    } catch (err) {
      setBookError(getErrorMessage(err)); // shown inside the popup
      setBooking(false);
    }
  };

  return (
    <div className="app-modal-overlay" onClick={() => !booking && onClose()}>
      <div
        className="app-modal"
        style={{ width: "min(760px, 94vw)", maxWidth: "94vw" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-appt-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="app-modal-header">
          <h2 id="book-appt-title">Book Appointment</h2>
          <button type="button" className="btn-icon" onClick={onClose} disabled={booking} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="app-modal-body">
          {/* SELECTED SLOT */}
          <div
            style={{
              display: "grid",
              gap: 4,
              padding: "10px 12px",
              marginBottom: 14,
              border: "1px solid var(--color-border)",
              borderRadius: "var(--radius-sm, 8px)",
              background: "var(--color-surface-alt)",
              fontSize: 14,
            }}
          >
            <div>
              <strong>{doctorName}</strong>
              {doctor.specialization ? ` · ${doctor.specialization}` : ""}
            </div>
            <div>{dateLabel}</div>
            <div>{timeLabel}</div>
          </div>

          {/* SEARCH */}
          <div className="field" style={{ marginBottom: 12 }}>
            <label htmlFor="patient-search">Search patient</label>
            <input
              id="patient-search"
              type="search"
              autoFocus
              autoComplete="off"
              placeholder="Phone number or MRN"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>

          {/* RESULTS */}
          <div style={{ marginBottom: 12, minHeight: 40 }}>
            {tooShort && (
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
                Type at least {MIN_SEARCH_LENGTH} characters of the phone number or MRN to search.
              </div>
            )}

            {!tooShort && searching && (
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Searching…</div>
            )}

            {!tooShort && !searching && searchError && <div className="error-text">{searchError}</div>}

            {!tooShort && !searching && !searchError && searched && results.length === 0 && (
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
                No patient found for “{typed}”. Check the number or MRN and try again.
              </div>
            )}

            {!tooShort && !searching && results.length > 0 && (
              <>
                <div style={{ marginBottom: 8, fontWeight: 600, fontSize: 13 }}>
                  {results.length === 1
                    ? "1 patient found"
                    : `${results.length} patients found — pick the right one`}
                </div>

                <ul
                  style={{
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                    display: "grid",
                    gap: 8,
                    maxHeight: 280,
                    overflowY: "auto",
                  }}
                >
                  {results.map((p) => {
                    const name = `${p.firstName} ${p.lastName}`.trim() || "—";
                    const isSelected = selected?.patientId === p.patientId;
                    const details = [
                      p.mrn && `MRN ${p.mrn}`,
                      p.mobileNumber,
                      p.gender,
                      ageFromDob(p.dateOfBirth),
                    ].filter(Boolean);

                    return (
                      <li key={p.patientId}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          disabled={booking}
                          onClick={() => setSelected(p)}
                          style={{
                            width: "100%",
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                            textAlign: "left",
                            padding: "10px 12px",
                            background: isSelected ? "var(--color-surface, #fff)" : "var(--color-surface-alt)",
                            border: `2px solid ${isSelected ? "var(--color-primary)" : "var(--color-border)"}`,
                            borderRadius: "var(--radius-sm, 8px)",
                            cursor: booking ? "wait" : "pointer",
                            font: "inherit",
                          }}
                        >
                          <span className="ads-avatar">
                            {p.firstName[0] || "?"}
                            {p.lastName[0] || ""}
                          </span>

                          <span style={{ flex: 1 }}>
                            <span style={{ display: "block", fontWeight: 600 }}>{name}</span>
                            <span style={{ display: "block", fontSize: 13, color: "var(--color-text-secondary)" }}>
                              {details.join(" · ")}
                            </span>
                          </span>

                          {isSelected && <span style={{ color: "var(--color-primary)", fontWeight: 600 }}>✓</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          {/* REASON */}
          <div className="field">
            <label htmlFor="booking-reason">Reason for visit (optional)</label>
            <input
              id="booking-reason"
              type="text"
              maxLength={200}
              placeholder="e.g. Follow-up, fever, check-up"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {bookError && (
            <div className="error-text" style={{ marginTop: 12 }}>
              {bookError}
            </div>
          )}
        </div>

        <div className="app-modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={booking}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={!selected || booking}>
            {booking
              ? "Booking…"
              : selected
              ? `Book for ${`${selected.firstName} ${selected.lastName}`.trim()}`
              : "Book appointment"}
          </button>
        </div>
      </div>
    </div>
  );
}