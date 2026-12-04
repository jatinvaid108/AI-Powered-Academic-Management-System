import { apiRequest } from './apiClient.js';

export function submitDemoRequest(values, signal) {
  return apiRequest('/demo-requests', {
    method: 'POST',
    body: values,
    signal,
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    skipRefresh: true,
  });
}
