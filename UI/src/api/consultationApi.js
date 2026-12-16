import axiosInstance from "./axiosInstance"; // same instance your visitApi / medicineApi use

// 404 = no consultation saved yet for this visit
export const getConsultationByVisit = (visitId) =>
  axiosInstance.get(`/Consultation/by-visit/${visitId}`);

export const getConsultationsByPatient = (patientId) =>
  axiosInstance.get(`/Consultation/by-patient/${patientId}`);

export const getConsultation = (id) => axiosInstance.get(`/Consultation/${id}`);

// body: { visitId, patientId, doctorId, chiefComplaint, complaintDurationValue,
//         complaintDurationUnit, medicalHistory, diagnosis, doctorNotes,
//         revisitDate, followUpType, followUpInstructions, status }
export const createConsultation = (data) => axiosInstance.post("/Consultation", data);

// same body without visitId / patientId / doctorId
export const updateConsultation = (id, data) => axiosInstance.put(`/Consultation/${id}`, data);

export const deleteConsultation = (id) => axiosInstance.delete(`/Consultation/${id}`);