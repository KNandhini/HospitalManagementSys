import axiosInstance from "./axiosInstance"; // same instance your visitApi / medicineApi use

export const getPrescriptionsByVisit = (visitId) =>
  axiosInstance.get(`/Prescription/by-visit/${visitId}`);

export const getPrescriptionsByPatient = (patientId) =>
  axiosInstance.get(`/Prescription/by-patient/${patientId}`);

export const getPrescription = (id) => axiosInstance.get(`/Prescription/${id}`);

// body: { visitId, patientId, doctorId, medicineId, dosage, route, frequency,
//         foodInstruction, duration, quantity, specialInstructions }
export const createPrescription = (data) => axiosInstance.post("/Prescription", data);

// body: { medicineId, dosage, route, frequency, foodInstruction, duration, quantity, specialInstructions }
export const updatePrescription = (id, data) => axiosInstance.put(`/Prescription/${id}`, data);

export const deletePrescription = (id) => axiosInstance.delete(`/Prescription/${id}`);