import api from "./axiosInstance"; // <- use the same axios instance your other api files import

// POST /api/investigation   { consultationId, testIds: [1,2] }
export const createInvestigation = (data) => api.post("/investigation", data);

// GET /api/investigation/by-visit/{visitId}
export const getInvestigationsByVisit = (visitId) =>
  api.get(`/investigation/by-visit/${visitId}`);

// GET /api/investigation/by-consultation/{consultationId}
export const getInvestigationsByConsultation = (consultationId) =>
  api.get(`/investigation/by-consultation/${consultationId}`);

// DELETE /api/investigation/{id}
export const deleteInvestigation = (id) => api.delete(`/investigation/${id}`);