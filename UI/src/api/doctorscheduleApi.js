import axiosInstance from "./axiosInstance";

export const createDoctorSchedule = (data) =>
  axiosInstance.post("/DoctorSchedule", data);

export const updateDoctorSchedule = (scheduleId, data) =>
  axiosInstance.put(`/DoctorSchedule/${scheduleId}`, data);

export const getDoctorSchedule = (doctorId, dateFrom, dateTo) =>
  axiosInstance.get(`/DoctorSchedule/doctor/${doctorId}`, {
    params: { dateFrom, dateTo },
  });

export const deleteDoctorSchedule = (scheduleId) =>
  axiosInstance.delete(`/DoctorSchedule/${scheduleId}`);

/* Weekly configuration (the template that repeats every week) */

export const getDoctorConfiguration = (doctorId) =>
  axiosInstance.get(`/DoctorSchedule/doctor/${doctorId}/configuration`);

export const saveDoctorConfiguration = (doctorId, sessions) =>
  axiosInstance.put(`/DoctorSchedule/doctor/${doctorId}/configuration`, {
    sessions,
  });

/* One-date changes (Update Schedule popup) and blocks — routes match DoctorScheduleController */

// Extra hours / extra day for ONE date  -> POST api/DoctorSchedule/doctor/{id}/update
// body: { scheduleDate, entryType: "ExtraHours" | "ExtraDay", sessions: [{ startTime, endTime, slotMinutes, allowBooking }], reason }
export const updateDoctorScheduleForDate = (doctorId, data) =>
  axiosInstance.post(`/DoctorSchedule/doctor/${doctorId}/update`, data);

// Leave / late arrival / meeting / training, whole day or a time range
// -> POST api/DoctorSchedule/doctor/{id}/block
// body: { dateFrom, dateTo, blockType, timeFrom, timeTo, reason }  (times null = full day)
// returns { scheduleId, affectedAppointments }
export const createDoctorBlock = (doctorId, data) =>
  axiosInstance.post(`/DoctorSchedule/doctor/${doctorId}/block`, data);

// Manual changes already saved for a doctor -> GET api/DoctorSchedule/doctor/{id}/changes
export const getDoctorChanges = (doctorId, dateFrom, dateTo) =>
  axiosInstance.get(`/DoctorSchedule/doctor/${doctorId}/changes`, {
    params: { dateFrom, dateTo },
  });

// Undo one manual change -> DELETE api/DoctorSchedule/change/{scheduleId}
export const cancelDoctorChange = (scheduleId) =>
  axiosInstance.delete(`/DoctorSchedule/change/${scheduleId}`);