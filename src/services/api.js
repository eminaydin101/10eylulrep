// src/services/api.js

import axios from 'axios';

// Backend sunucumuzun adresini burada tanımlıyoruz
const apiClient = axios.create({
    baseURL: 'http://localhost:3001/api',
    headers: {
        'Content-Type': 'application/json'
    }
});

// Otomatik olarak her isteğe JWT token'ı ekleyen mekanizma
apiClient.interceptors.request.use((config) => {
    // DEĞİŞİKLİK: 'session' olarak güncellendi
    const sessionString = localStorage.getItem('session');
    if (sessionString) {
        try {
            const session = JSON.parse(sessionString);
            if (session && session.token) {
                config.headers.Authorization = `Bearer ${session.token}`;
            }
        } catch (error) {
            console.error('Token okuma hatası:', error);
            localStorage.removeItem('session');
        }
    }
    return config;
}, (error) => {
    return Promise.reject(error);
});

// Response interceptor - 401 hatalarında otomatik logout
apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('session');
            window.location.reload();
        }
        return Promise.reject(error);
    }
);

// --- Kimlik Doğrulama (Auth) Fonksiyonları ---
export const login = (credentials) => apiClient.post('/auth/login', credentials);
export const register = (userData) => apiClient.post('/auth/register', userData);
export const forgotPassword = (data) => apiClient.post('/auth/forgot-password', data);
export const resetPassword = (data) => apiClient.post('/auth/reset-password', data);
export const verifyEmail = (data) => apiClient.post('/auth/verify-email', data);

// --- Veri (Data) Fonksiyonları ---
export const getInitialData = () => apiClient.get('/processes/initial-data');
export const createProcess = (processData) => apiClient.post('/processes', processData);
export const updateProcess = (id, processData) => apiClient.put(`/processes/${id}`, processData);
export const deleteProcess = (id) => apiClient.delete(`/processes/${id}`);

// --- Kullanıcı (Users) Fonksiyonları ---
export const createUser = (userData) => apiClient.post('/users', userData);
export const updateUser = (id, userData) => apiClient.put(`/users/${id}`, userData);
export const deleteUser = (id) => apiClient.delete(`/users/${id}`);

// --- Kategori & Firma Fonksiyonları (YENİ & DÜZENLENMİŞ) ---
export const getCategoriesAndCompanies = () => apiClient.get('/categories-and-companies');
export const addCategory = (data) => apiClient.post('/categories', data);
export const deleteCategory = (id) => apiClient.delete(`/categories/${id}`);
export const addSubCategory = (data) => apiClient.post('/subcategories', data);
export const deleteSubCategory = (id) => apiClient.delete(`/subcategories/${id}`);
export const addCompany = (data) => apiClient.post('/companies', data);
export const deleteCompany = (id) => apiClient.delete(`/companies/${id}`);
export const addLocation = (data) => apiClient.post('/locations', data);
export const deleteLocation = (id) => apiClient.delete(`/locations/${id}`);

// --- Kullanıcı Ayarları (User Settings) Fonksiyonları ---
// DÜZELTME: API -> apiClient olarak değiştirildi
export const getUserSettings = () => {
    return apiClient.get('/user-settings');
};

// DÜZELTME: API -> apiClient olarak değiştirildi
export const saveUserSettings = (settings) => {
    return apiClient.post('/user-settings', settings);
};

// --- Dosya (File) Fonksiyonları ---
export const uploadFiles = (processId, formData) => {
    return apiClient.post(`/files/upload/${processId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    });
};
export const getProcessFiles = (processId) => apiClient.get(`/files/${processId}`);
export const downloadFile = (fileId) => apiClient.get(`/files/download/${fileId}`, { responseType: 'blob' });
export const deleteFile = (fileId) => apiClient.delete(`/files/${fileId}`);

// --- Sistem (System) Fonksiyonları ---
export const getSystemSettings = () => apiClient.get('/system/settings');
export const updateSystemSettings = (formData) => {
    return apiClient.post('/system/settings', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    });
};

// --- Backup (Yedekleme) Fonksiyonları ---
export const getBackups = () => apiClient.get('/backup');
export const createDatabaseBackup = () => apiClient.post('/backup/database');
export const importBackup = (formData) => {
  return apiClient.post('/backup/import', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};
export const downloadBackup = (fileName) => apiClient.get(`/backup/download/${fileName}`, { responseType: 'blob' });
export const deleteBackup = (fileName) => apiClient.delete(`/backup/${fileName}`);
export const cleanTempFiles = () => apiClient.post('/backup/clean-temp');
export const generateSystemReport = () => apiClient.post('/backup/system-report');
export const clearAllLogs = () => apiClient.post('/backup/clear-logs');
export const factoryReset = () => apiClient.post('/backup/factory-reset');


// --- Mesajlaşma (Messages) Fonksiyonları ---
export const getMessages = (userId) => apiClient.get(`/messages/${userId}`);
export const sendMessage = (messageData) => apiClient.post('/messages', messageData);
export const markMessageAsRead = (messageId) => apiClient.put(`/messages/${messageId}/read`);
export const getConversation = (userId1, userId2) => apiClient.get(`/messages/conversation/${userId1}/${userId2}`);