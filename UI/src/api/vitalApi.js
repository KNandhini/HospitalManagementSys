import axiosInstance from "./axiosInstance";
/* ---------- master list ---------- */

// GET api/Vital/master?activeOnly=true
export const getVitalMaster = (activeOnly = true) =>
  axiosInstance.get("/VitalMaster", { params: { activeOnly } });

// POST api/Vital/master   body: { vitalCode, vitalName, unit, minValue, maxValue, decimalPlaces, sortOrder, isActive }
export const createVitalMaster = (data) => axiosInstance.post("/VitalMaster", data);

// PUT api/Vital/master/{id}
export const updateVitalMaster = (id, data) => axiosInstance.put(`/VitalMaster/${id}`, data);

// DELETE api/Vital/master/{id}
export const deleteVitalMaster = (id) => axiosInstance.delete(`/VitalMaster/${id}`);
