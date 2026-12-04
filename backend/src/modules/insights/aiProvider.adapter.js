const prohibited = /\b(diagnos\w*|disabilit\w*|intelligen\w*|personality\w*|disciplin\w*|promotion\w*|punish\w*|grade\w*)/i;
// The Gemini Interactions REST endpoint currently requires this revision header.
// Keep it explicit so a server-side API revision change is reviewed intentionally.
const geminiApiRevision = '2026-05-20';

export class AiProviderError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export function providerPayload({ kind, evidence }) {
  // This allowlist deliberately excludes all tenant and student identifiers, names and raw records.
  return {
    kind,
    attendance: evidence.attendance ? { present: evidence.attendance.present, marked: evidence.attendance.marked, rate: evidence.attendance.rate, consecutiveAbsences: evidence.attendance.consecutiveAbsences } : undefined,
    performance: evidence.performance ? { comparableExaminations: evidence.performance.comparableExaminations, latestPercentage: evidence.performance.latestPercentage, previousPercentage: evidence.performance.previousPercentage, change: evidence.performance.change } : undefined,
  };
}

export function validateGeneratedText(value, maxOutputChars) {
  if (typeof value !== 'string') throw new AiProviderError('AI_INVALID_OUTPUT', 'The AI provider returned an invalid response');
  const text = value.trim();
  if (!text || text.length > maxOutputChars || prohibited.test(text)) throw new AiProviderError('AI_INVALID_OUTPUT', 'The AI provider returned an invalid response');
  return text;
}

function mockText(payload) {
  if (payload.kind === 'ATTENDANCE_CONCERN') return `Recorded attendance is ${payload.attendance.rate}% across ${payload.attendance.marked} marked day(s). Please review the available attendance record.`;
  if (payload.kind === 'PERFORMANCE_TREND') return `Comparable recorded examination performance changed by ${payload.performance.change} percentage point(s). Please review the available assessments.`;
  return 'Based on the recorded academic indicators, continued staff review may be helpful.';
}

export function geminiRequestBody(payload, maxOutputTokens) {
  return {
    model: 'configured-at-runtime',
    input: `Write one neutral, advisory academic observation for staff review. Do not diagnose, predict, assign a grade, recommend promotion/discipline, or state any personal identity. Use only this de-identified JSON evidence: ${JSON.stringify(payload)}`,
    response_format: { type: 'text', mime_type: 'application/json', schema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
    generation_config: { max_output_tokens: maxOutputTokens, temperature: 0.2 },
    store: false,
    background: false,
    tools: [],
  };
}

function geminiText(body) {
  const raw = body?.output_text ?? body?.steps?.flatMap((step) => step?.content ?? []).find((part) => typeof part?.text === 'string')?.text;
  if (typeof raw !== 'string') throw new AiProviderError('AI_INVALID_OUTPUT', 'The AI provider returned an invalid response');
  try { return JSON.parse(raw).text; } catch { throw new AiProviderError('AI_INVALID_OUTPUT', 'The AI provider returned an invalid response'); }
}

function errorForStatus(status) {
  if (status === 401 || status === 403) return new AiProviderError('AI_INVALID_CREDENTIALS', 'The AI provider rejected credentials');
  if (status === 404 || status === 400) return new AiProviderError('AI_INVALID_MODEL', 'The AI provider rejected the requested model');
  if (status === 429) return new AiProviderError('AI_QUOTA_EXHAUSTED', 'The AI provider quota is unavailable');
  return new AiProviderError('AI_UNAVAILABLE', 'The AI provider is unavailable');
}

async function requestGemini({ fetchImpl, apiKey, model, payload, timeoutMs, maxOutputTokens, maxOutputChars }) {
  const controller = new globalThis.AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST', signal: controller.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey, 'api-revision': geminiApiRevision },
      body: JSON.stringify({ ...geminiRequestBody(payload, maxOutputTokens), model }),
    });
    if (!response.ok) throw errorForStatus(response.status);
    let body;
    try { body = await response.json(); } catch { throw new AiProviderError('AI_INVALID_OUTPUT', 'The AI provider returned an invalid response'); }
    return { text: validateGeneratedText(geminiText(body), maxOutputChars), payload };
  } catch (error) {
    if (error instanceof AiProviderError) throw error;
    if (error?.name === 'AbortError') throw new AiProviderError('AI_TIMEOUT', 'The AI provider timed out');
    throw new AiProviderError('AI_UNAVAILABLE', 'The AI provider is unavailable');
  } finally { clearTimeout(timer); }
}

export function createAiProvider({ provider = 'disabled', model, apiKey, timeoutMs = 2500, maxOutputChars = 500, maxOutputTokens = 160, fetchImpl = globalThis.fetch } = {}) {
  if (provider === 'disabled') return { provider, model: null, async generate() { throw new AiProviderError('AI_DISABLED', 'AI generation is disabled'); } };
  if (provider === 'mock') return {
    provider: 'mock', model: model || 'classwise-mock-v1', timeoutMs,
    async generate(input) { const payload = providerPayload(input); return { text: validateGeneratedText(mockText(payload), maxOutputChars), payload }; },
  };
  if (provider !== 'gemini' || !apiKey || !model || typeof fetchImpl !== 'function') throw new AiProviderError('AI_PROVIDER_UNAVAILABLE', 'No external AI provider is configured');
  return {
    provider: 'gemini', model, timeoutMs,
    async generate(input) {
      const payload = providerPayload(input);
      // Retry once only for an unavailable upstream; never retry bad credentials, malformed output, or quota failures.
      try { return await requestGemini({ fetchImpl, apiKey, model, payload, timeoutMs, maxOutputTokens, maxOutputChars }); }
      catch (error) {
        if (error?.code !== 'AI_UNAVAILABLE') throw error;
        return requestGemini({ fetchImpl, apiKey, model, payload, timeoutMs, maxOutputTokens, maxOutputChars });
      }
    },
  };
}
