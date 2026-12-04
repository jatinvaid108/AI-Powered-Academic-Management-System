import { apiRequest } from './apiClient.js';
import { queryString } from './platformApi.js';

export const teacherApi = {
  overview: (query = {}, signal) =>
    apiRequest(`/teacher/overview?${queryString(query)}`, { signal }),
  classes: (query = {}, signal) => apiRequest(`/teacher/classes?${queryString(query)}`, { signal }),
  roster: (classId, query = {}, signal) =>
    apiRequest(`/teacher/classes/${classId}/students?${queryString(query)}`, { signal }),
  students: (query = {}, signal) =>
    apiRequest(`/teacher/students?${queryString(query)}`, { signal }),
  student: (studentId, query = {}, signal) =>
    apiRequest(`/teacher/students/${studentId}?${queryString(query)}`, { signal }),
  attendance: (resource, query = {}, options = {}) =>
    apiRequest(`/attendance/${resource}?${queryString(query)}`, options),
  examinations: (query = {}, signal) =>
    apiRequest(`/examinations/?${queryString(query)}`, { signal }),
  examinationRoster: (examId, query = {}, signal) =>
    apiRequest(`/examinations/${examId}/roster?${queryString(query)}`, { signal }),
  saveMarks: (examId, body) => apiRequest(`/examinations/${examId}/marks`, { method: 'PUT', body }),
};
