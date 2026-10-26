import axiosInstance from "./axiosInstance";

// POST api/Visit   body: { appointmentId }   -> { visitId, visitNumber }
export const createVisit = (appointmentId) => axiosInstance.post("/Visit", { appointmentId });

// GET api/Visit/{id}
export const getVisit = (visitId) => axiosInstance.get(`/Visit/${visitId}`);

// GET api/Visit/by-appointment/{appointmentId}
export const getVisitByAppointment = (appointmentId) =>
  axiosInstance.get(`/Visit/by-appointment/${appointmentId}`);

// PUT api/Visit/{id}/vitals   body: { heartRate, oxygenSaturation, temperature, glucoseLevel }
//export const saveVisitVitals = (visitId, data) => axiosInstance.put(`/Visit/${visitId}/vitals`, data);




// GET api/Visit/{visitId}/vitals
export const getVisitVitals = (visitId) => axiosInstance.get(`/Visit/${visitId}/vitals`);
 
// PUT api/Visit/{visitId}/vitals   body: { vitals: [{ vitalMasterId, value }] }
export const saveVisitVitalList = (visitId, vitals) =>
  axiosInstance.put(`/Visit/${visitId}/vitals`, { vitals });
 
// DELETE api/Visit/{visitId}/vitals/{vitalMasterId}
export const deleteVisitVital = (visitId, vitalMasterId) =>
  axiosInstance.delete(`/Visit/${visitId}/vitals/${vitalMasterId}`);