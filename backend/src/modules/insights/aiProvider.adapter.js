const prohibited = /\b(diagnos\w*|disabilit\w*|intelligen\w*|personality\w*|disciplin\w*|promotion\w*|punish\w*|grade\w*)/i;

export class AiProviderError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export function providerPayload({ kind, evidence }) {
  // This allowlist deliberately excludes all tenant and student identifiers, names and raw records.
  return { kind, attendance: evidence.attendance ? { present: evidence.attendance.present, marked: evidence.attendance.marked, rate: evidence.attendance.rate, consecutiveAbsences: evidence.attendance.consecutiveAbsences } : undefined, performance: evidence.performance ? { comparableExaminations: evidence.performance.comparableExaminations, latestPercentage: evidence.performance.latestPercentage, previousPercentage: evidence.performance.previousPercentage, change: evidence.performance.change } : undefined };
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

export function createAiProvider({ provider = 'disabled', model, timeoutMs = 2500, maxOutputChars = 500 } = {}) {
  if (provider === 'disabled') return { provider, model: null, async generate() { throw new AiProviderError('AI_DISABLED', 'AI generation is disabled'); } };
  if (provider !== 'mock') throw new AiProviderError('AI_PROVIDER_UNAVAILABLE', 'No external AI provider is configured');
  return {
    provider: 'mock', model: model || 'classwise-mock-v1', timeoutMs,
    async generate(input) {
      const payload = providerPayload(input);
      // Mock output is explicit development/test output; it performs no network or tool access.
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new AiProviderError('AI_TIMEOUT', 'The AI provider timed out')), timeoutMs);
        Promise.resolve({ text: validateGeneratedText(mockText(payload), maxOutputChars), payload }).then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
      });
    },
  };
}
