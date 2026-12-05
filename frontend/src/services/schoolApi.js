import { apiRequest } from './apiClient.js';
import { queryString } from './platformApi.js';

export const schoolApi = {
  list: (resource, query = {}, signal) =>
    apiRequest(`/admin/${resource}?${queryString(query)}`, { signal }),
  detail: (resource, signal) => apiRequest(`/admin/${resource}`, { signal }),
  write: (resource, body, method = 'POST') => apiRequest(`/admin/${resource}`, { method, body }),
  attendance: (resource, query = {}, options = {}) =>
    apiRequest(`/attendance/${resource}?${queryString(query)}`, options),
};

// Reference selectors traverse server pagination; they never silently truncate at 100 records.
export async function allSchoolRecords(resource, signal) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const result = await schoolApi.list(resource, { page, limit: 100 }, signal);
    items.push(...result.items);
    if (items.length >= result.total || !result.items.length) return items;
  }
}
