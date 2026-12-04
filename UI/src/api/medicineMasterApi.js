import axiosInstance from "./axiosInstance";

export const getCategories = () => axiosInstance.get("/MedicineMaster/Categories");
export const getTypes = () => axiosInstance.get("/MedicineMaster/Types");
export const getUnits = () => axiosInstance.get("/MedicineMaster/Units");
export const getMedicines = (filters = {}) => axiosInstance.get("/MedicineMaster", { params: filters });
export const getMedicineById = (id) => axiosInstance.get(`/MedicineMaster/${id}`);
export const createMedicine = (data) => axiosInstance.post("/MedicineMaster", data);
export const updateMedicine = (id, data) => axiosInstance.put(`/MedicineMaster/${id}`, data);
export const deleteMedicine = (id) => axiosInstance.delete(`/MedicineMaster/${id}`);
