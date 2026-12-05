import { apiRequest } from './apiClient.js';
import { queryString } from './platformApi.js';

const query = (value = {}) => queryString(value);
export const academicApi = {
  exams: (filters = {}, signal) => apiRequest(`/examinations/?${query(filters)}`, { signal }),
  exam: (id, filters = {}, signal) =>
    apiRequest(`/examinations/${id}?${query(filters)}`, { signal }),
  createExam: (body) => apiRequest('/examinations/', { method: 'POST', body }),
  updateExam: (id, body) => apiRequest(`/examinations/${id}`, { method: 'PATCH', body }),
  transitionExam: (id, body) => apiRequest(`/examinations/${id}/status`, { method: 'PATCH', body }),
  reopenExam: (id, body) => apiRequest(`/examinations/${id}/reopen`, { method: 'POST', body }),
  roster: (id, filters, signal) =>
    apiRequest(`/examinations/${id}/roster?${query(filters)}`, { signal }),
  results: (id, filters = {}, signal) =>
    apiRequest(`/examinations/${id}/results?${query(filters)}`, { signal }),
  saveMarks: (id, body) => apiRequest(`/examinations/${id}/marks`, { method: 'PUT', body }),
  correctMark: (examId, markId, body) =>
    apiRequest(`/examinations/${examId}/marks/${markId}/corrections`, { method: 'POST', body }),
  reports: (filters = {}, signal) => apiRequest(`/report-cards/?${query(filters)}`, { signal }),
  report: (id, signal) => apiRequest(`/report-cards/${id}`, { signal }),
  draftReport: (body) => apiRequest('/report-cards/drafts', { method: 'POST', body }),
  classDrafts: (body) => apiRequest('/report-cards/drafts/class', { method: 'POST', body }),
  issueReport: (body) => apiRequest('/report-cards/drafts/issue', { method: 'POST', body }),
  supersedeReport: (id, body) =>
    apiRequest(`/report-cards/${id}/supersede`, { method: 'POST', body }),
  downloadDraft: (body) =>
    apiRequest('/report-cards/drafts/pdf', { method: 'POST', body, responseType: 'blob' }),
  downloadReport: (id) => apiRequest(`/report-cards/${id}/pdf`, { responseType: 'blob' }),
  analytics: (filters, signal) => apiRequest(`/analytics/dashboard?${query(filters)}`, { signal }),
  studentAnalytics: (studentId, filters, signal) =>
    apiRequest(`/analytics/students/${studentId}?${query(filters)}`, { signal }),
  insights: (filters = {}, signal) => apiRequest(`/insights/?${query(filters)}`, { signal }),
  insight: (id, signal) => apiRequest(`/insights/${id}`, { signal }),
  generateInsights: (body) => apiRequest('/insights/generate', { method: 'POST', body }),
  manualRemark: (body) => apiRequest('/insights/manual-remarks', { method: 'POST', body }),
  reviewInsight: (id, body) => apiRequest(`/insights/${id}/review`, { method: 'PATCH', body }),
};
