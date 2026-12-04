import api from './axiosInstance';
export const getDepartments = () => api.get('/TestMaster/Departments');
export const getCategories = () => api.get('/TestMaster/Categories');
export const getSampleTypes = () => api.get('/TestMaster/SampleTypes');
export const getTests = (params = {}) => api.get('/TestMaster', {params});
export const getTestById = id => api.get(`/TestMaster/${id}`);
export const createTest = data => api.post('/TestMaster', data);
export const updateTest = (id,data) => api.put(`/TestMaster/${id}`,data);
export const deleteTest = id => api.delete(`/TestMaster/${id}`);
