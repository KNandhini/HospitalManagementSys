import axiosInstance from "./axiosInstance";

// GET api/Appointment
export const getAppointments = () => axiosInstance.get("/Appointment");

// POST api/Appointment   body: { patientId, doctorId, appointmentDate, reason }
export const bookAppointment = (data) => axiosInstance.post("/Appointment", data);

// POST api/Appointment/{id}/cancel   (the controller has no DELETE)
export const cancelAppointment = (id) => axiosInstance.post(`/Appointment/${id}/cancel`);

// There is NO reschedule action in AppointmentController yet (see below).
export const rescheduleAppointment = (id, data) =>
  axiosInstance.put(`/Appointment/${id}/reschedule`, data);

// GET api/Appointment/patients/search?q=...
export const searchBookingPatients = (term) =>
  axiosInstance.get("/Appointment/patients/search", { params: { q: term } });