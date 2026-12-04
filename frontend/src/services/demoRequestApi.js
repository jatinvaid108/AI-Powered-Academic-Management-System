import { apiRequest } from './apiClient.js';

export function submitDemoRequest(values, signal, submissionKey = crypto.randomUUID()) {
  return apiRequest('/demo-requests', {
    method: 'POST',
    body: values,
    signal,
    headers: { 'Idempotency-Key': submissionKey },
    skipRefresh: true,
  });
}
