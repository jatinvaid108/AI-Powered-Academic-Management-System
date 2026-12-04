import { apiRequest } from './apiClient.js';

export function queryString(values = {}) {
  return new URLSearchParams(
    Object.entries(values).filter(([, value]) => value !== '' && value !== undefined),
  ).toString();
}
const root = '/platform';
export const platformApi = {
  overview: (signal) => apiRequest(`${root}/overview`, { signal }),
  list: (resource, query, signal) =>
    apiRequest(`${root}/${resource}?${queryString(query)}`, { signal }),
  detail: (resource, signal) => apiRequest(`${root}/${resource}`, { signal }),
  create: (resource, body) => apiRequest(`${root}/${resource}`, { method: 'POST', body }),
  update: (resource, body) => apiRequest(`${root}/${resource}`, { method: 'PATCH', body }),
};
