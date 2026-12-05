import mongoose from 'mongoose';
import { AcademicClass } from '../academic/class.model.js';
import { Enrollment } from '../students/enrollment.model.js';
import { AttendanceRecord } from '../attendance/attendanceRecord.model.js';
import { AttendanceRegister } from '../attendance/attendanceRegister.model.js';
import { effectiveAssignmentDateRanges, findClassTeacherAssignments, hasSubjectTeacherAssignment } from '../academic/teacherAssignment.authorization.js';
import { AuditEvent } from '../audit/auditEvent.model.js';
import { AcademicInsight } from './academicInsight.model.js';
import { attendanceIndicators, evidenceFingerprint, observationsFor, performanceIndicators, policyConfigured } from './academicIndicators.service.js';
import { AiProviderError } from './aiProvider.adapter.js';

const denied = { code: 'FORBIDDEN' };
const conflict = (code) => ({ code });
const includesAttendanceEvidence = (item) => item.kind === 'ATTENDANCE_CONCERN' || item.indicators?.attendance != null;
const today = () => new Date().toISOString().slice(0, 10);
const id = (value) => new mongoose.Types.ObjectId(value);
const sourceRevisions = ({ attendance, performance, policy }) => [
  { source: 'ATTENDANCE', revision: `${attendance.present}:${attendance.marked}:${attendance.consecutiveAbsences}` },
  { source: 'EXAMINATION', revision: performance.points.map((point) => `${point.examId}:${point.percentage}`).join('|') || 'none' },
  { source: 'MARKS', revision: performance.change == null ? 'incomplete' : String(performance.change) },
  { source: 'POLICY', revision: policy.version },
];

async function authorization({ schoolId, auth, filters }) {
  const academicClass = await AcademicClass.findOne({ _id: filters.classId, schoolId, sessionId: filters.sessionId }).lean();
  if (!academicClass) return null;
  if (auth.user.role === 'SCHOOL_ADMIN') return { academicClass, classTeacher: true, unrestrictedAttendance: true };
  if (auth.user.role !== 'TEACHER') return denied;
  const dateKey = filters.toDate ?? today();
  const common = { schoolId, teacherId: auth.user._id, sessionId: filters.sessionId, classId: filters.classId, dateKey };
  const classAssignments = await findClassTeacherAssignments(common);
  if (classAssignments.length) return { academicClass, classTeacher: true, classAssignments };
  // Subject teachers may only work with a selected assigned subject and never see attendance-only observations.
  if (!filters.subjectId || !await hasSubjectTeacherAssignment({ ...common, subjectId: filters.subjectId })) return denied;
  return { academicClass, classTeacher: false };
}

async function buildEvidence({ schoolId, auth, filters, analyticsRepository, policy }) {
  const access = await authorization({ schoolId, auth, filters });
  if (!access || access.code) return access;
  const enrollment = await Enrollment.findOne({ schoolId, sessionId: filters.sessionId, classId: filters.classId, studentId: filters.studentId }).lean();
  if (!enrollment) return null;
  const analytics = await analyticsRepository.student({ schoolId, auth, filters });
  if (!analytics || analytics.code) return analytics;
  const dateKey = filters.toDate ?? today();
  const dateRanges = access.classTeacher && !access.unrestrictedAttendance
    ? effectiveAssignmentDateRanges(access.classAssignments, { fromDate: filters.fromDate, toDate: dateKey })
    : null;
  const range = dateRanges
    ? (dateRanges.length ? { $or: dateRanges } : null)
    : filters.fromDate || filters.toDate ? { dateKey: { ...(filters.fromDate ? { $gte: filters.fromDate } : {}), ...(filters.toDate ? { $lte: filters.toDate } : {}) } } : {};
  const attendanceRows = access.classTeacher && range ? await (async () => {
    const [registers, rows] = await Promise.all([
      AttendanceRegister.find({ schoolId, sessionId: filters.sessionId, classId: filters.classId, status: { $in: ['SUBMITTED', 'LOCKED'] }, ...range }, { dateKey: 1, expectedEnrollmentIds: 1 }).sort({ dateKey: 1, _id: 1 }).lean(),
      AttendanceRecord.find({ schoolId, sessionId: filters.sessionId, classId: filters.classId, studentId: filters.studentId, ...range }, { dateKey: 1, status: 1 }).lean(),
    ]);
    const statusByDate = new Map(rows.map((row) => [row.dateKey, row.status]));
    return registers.filter((register) => register.expectedEnrollmentIds.some((enrollmentId) => String(enrollmentId) === String(enrollment._id))).map((register) => ({ dateKey: register.dateKey, status: statusByDate.get(register.dateKey) ?? null }));
  })() : [];
  const attendance = access.classTeacher ? attendanceIndicators(attendanceRows) : { present: 0, marked: 0, rate: null, consecutiveAbsences: 0 };
  const performance = performanceIndicators(analytics.examinations);
  return { access, enrollment, attendance, performance, scope: { sessionId: filters.sessionId, classId: filters.classId, studentId: filters.studentId, subjectId: filters.subjectId ?? null }, sourceRevisions: sourceRevisions({ attendance, performance, policy }) };
}

function period(filters, performance) { return { fromDate: filters.fromDate ?? null, toDate: filters.toDate ?? null, examIds: performance.points.map((point) => id(point.examId)) }; }
function serialise(item) {
  if (!item) return item;
  const value = item.toObject ? item.toObject() : item;
  return { ...value, _id: String(value._id), schoolId: String(value.schoolId), sessionId: String(value.sessionId), studentId: value.studentId ? String(value.studentId) : null, classId: value.classId ? String(value.classId) : null, subjectId: value.subjectId ? String(value.subjectId) : null, enrollmentId: value.enrollmentId ? String(value.enrollmentId) : null, generatedBy: String(value.generatedBy), reviewedBy: value.reviewedBy ? String(value.reviewedBy) : null };
}

export function createInsightsRepository({ analyticsRepository, aiProvider, policy = null } = {}) {
  return {
    async generate({ schoolId, auth, actorId, filters }) {
      if (!policyConfigured(policy)) return conflict('INSIGHT_POLICY_REQUIRED');
      const built = await buildEvidence({ schoolId, auth, filters, analyticsRepository, policy });
      if (!built || built.code) return built;
      const candidates = observationsFor({ attendance: built.attendance, performance: built.performance, policy, subjectId: filters.subjectId });
      if (!built.access.classTeacher) candidates.splice(0, candidates.length, ...candidates.filter((candidate) => candidate.kind === 'PERFORMANCE_TREND'));
      if (!candidates.length) {
        const insufficientAttendance = built.access.classTeacher && built.attendance.marked < (policy.rules.minimumMarkedDays ?? 1);
        const insufficientComparison = Boolean(filters.subjectId) && built.performance.comparableExaminations < (policy.rules.minimumComparableExaminations ?? 2);
        return { status: insufficientAttendance || insufficientComparison ? 'INSUFFICIENT_EVIDENCE' : 'NO_SUPPORTED_OBSERVATIONS', items: [] };
      }
      // A personalized remark is a separate reviewable draft, never a replacement for the deterministic observations.
      if (aiProvider.provider !== 'disabled') candidates.push({ kind: 'REMARK', subjectId: filters.subjectId ?? null, evidence: { ...(built.access.classTeacher ? { attendance: built.attendance } : {}), performance: built.performance } });
      const items = [];
      for (const candidate of candidates) {
        const evidence = candidate.evidence;
        const fingerprint = evidenceFingerprint({ scope: built.scope, evidence, policyVersion: policy.version, kind: candidate.kind });
        let saved = await AcademicInsight.findOne({ schoolId, inputFingerprint: fingerprint }).lean();
        if (saved) { items.push(serialise(saved)); continue; }
        let generated = null;
        try { generated = await aiProvider.generate({ kind: candidate.kind, evidence }); } catch (error) {
          if (!(error instanceof AiProviderError) || error.code !== 'AI_DISABLED') throw error;
        }
        const source = generated ? 'AI' : 'RULE';
        try {
          saved = await AcademicInsight.create({ schoolId, sessionId: filters.sessionId, scopeType: 'STUDENT', studentId: filters.studentId, enrollmentId: built.enrollment._id, classId: filters.classId, subjectId: candidate.subjectId, kind: candidate.kind, evidencePeriod: period(filters, built.performance), indicators: evidence, ruleVersion: policy.version, inputFingerprint: fingerprint, sourceRevisions: built.sourceRevisions, source, provider: generated ? aiProvider.provider : 'disabled', model: generated ? aiProvider.model : null, promptVersion: generated ? 'b9-v1' : null, draftText: generated?.text ?? null, status: 'DRAFT', generatedBy: actorId });
        } catch (error) {
          if (error?.code === 11000) saved = await AcademicInsight.findOne({ schoolId, inputFingerprint: fingerprint }); else throw error;
        }
        if (saved) { await AuditEvent.create({ schoolId, actorId, action: 'INSIGHT_GENERATED', entityType: 'ACADEMIC_INSIGHT', entityId: saved._id }); items.push(serialise(saved)); }
      }
      return { status: aiProvider.provider === 'disabled' ? 'RULES_ONLY_AI_DISABLED' : 'GENERATED', items };
    },
    async createManualRemark({ schoolId, auth, actorId, filters, text }) {
      const built = await buildEvidence({ schoolId, auth, filters, analyticsRepository, policy: policyConfigured(policy) ? policy : { version: 'manual-v1', rules: {} } });
      if (!built || built.code) return built;
      if (!built.access.classTeacher) return denied;
      const ruleVersion = policyConfigured(policy) ? policy.version : 'manual-v1';
      const fingerprint = evidenceFingerprint({ scope: built.scope, evidence: { text }, policyVersion: ruleVersion, kind: 'REMARK' });
      const item = await AcademicInsight.create({ schoolId, sessionId: filters.sessionId, scopeType: 'STUDENT', studentId: filters.studentId, enrollmentId: built.enrollment._id, classId: filters.classId, subjectId: filters.subjectId ?? null, kind: 'REMARK', evidencePeriod: period(filters, built.performance), indicators: { attendance: built.attendance, performance: built.performance }, ruleVersion, inputFingerprint: fingerprint, sourceRevisions: built.sourceRevisions, source: 'MANUAL', draftText: text, status: 'DRAFT', generatedBy: actorId });
      await AuditEvent.create({ schoolId, actorId, action: 'INSIGHT_GENERATED', entityType: 'ACADEMIC_INSIGHT', entityId: item._id });
      return serialise(item);
    },
    async list({ schoolId, auth, filters }) {
      const query = { schoolId, ...(filters.sessionId ? { sessionId: filters.sessionId } : {}), ...(filters.classId ? { classId: filters.classId } : {}), ...(filters.studentId ? { studentId: filters.studentId } : {}), ...(filters.subjectId ? { subjectId: filters.subjectId } : {}), ...(filters.status ? { status: filters.status } : {}), ...(filters.kind ? { kind: filters.kind } : {}) };
      let items = await AcademicInsight.find(query).sort({ createdAt: -1, _id: -1 }).lean();
      if (auth.user.role === 'TEACHER') {
        items = (await Promise.all(items.map(async (item) => {
          const access = await authorization({ schoolId, auth, filters: { sessionId: String(item.sessionId), classId: String(item.classId), studentId: String(item.studentId), subjectId: item.subjectId ? String(item.subjectId) : undefined, toDate: item.evidencePeriod?.toDate ?? undefined } });
          const permitted = access && !access.code && (access.classTeacher || (Boolean(item.subjectId) && !includesAttendanceEvidence(item)));
          return permitted ? item : null;
        }))).filter(Boolean);
      }
      const total = items.length;
      return { items: items.slice((filters.page - 1) * filters.limit, filters.page * filters.limit).map(serialise), total, page: filters.page, limit: filters.limit };
    },
    async detail({ schoolId, auth, id: insightId }) {
      const item = await AcademicInsight.findOne({ _id: insightId, schoolId }).lean(); if (!item) return null;
      if (auth.user.role === 'SCHOOL_ADMIN') return serialise(item);
      const access = await authorization({ schoolId, auth, filters: { sessionId: String(item.sessionId), classId: String(item.classId), studentId: String(item.studentId), subjectId: item.subjectId ? String(item.subjectId) : undefined, toDate: item.evidencePeriod?.toDate ?? undefined } });
      if (!access || access.code || (!access.classTeacher && (!item.subjectId || includesAttendanceEvidence(item)))) return denied;
      return serialise(item);
    },
    async review({ schoolId, auth, actorId, id: insightId, action, text }) {
      const item = await this.detail({ schoolId, auth, id: insightId }); if (!item || item.code) return item;
      if (item.status !== 'DRAFT') return conflict('INSIGHT_NOT_REVIEWABLE');
      if (action === 'APPROVE' && !(text || item.draftText)) return conflict('INSIGHT_REVIEW_TEXT_REQUIRED');
      if (item.source !== 'MANUAL') {
        const filters = { sessionId: item.sessionId, classId: item.classId, studentId: item.studentId, subjectId: item.subjectId ?? undefined, fromDate: item.evidencePeriod?.fromDate ?? undefined, toDate: item.evidencePeriod?.toDate ?? undefined };
        const built = await buildEvidence({ schoolId, auth, filters, analyticsRepository, policy });
        if (!built || built.code) return built ?? denied;
        const fresh = observationsFor({ attendance: built.attendance, performance: built.performance, policy, subjectId: filters.subjectId }).find((candidate) => candidate.kind === item.kind);
        const fingerprint = fresh ? evidenceFingerprint({ scope: built.scope, evidence: fresh.evidence, policyVersion: policy.version, kind: item.kind }) : null;
        if (fingerprint !== item.inputFingerprint) {
          await AcademicInsight.updateOne({ _id: insightId, schoolId, status: 'DRAFT' }, { $set: { status: 'STALE', reviewedBy: actorId, reviewedAt: new Date() } });
          await AuditEvent.create({ schoolId, actorId, action: 'INSIGHT_DISCARDED', entityType: 'ACADEMIC_INSIGHT', entityId: insightId, reason: 'Source academic indicators changed before review' });
          return conflict('INSIGHT_STALE');
        }
      }
      if (auth.user.role === 'TEACHER' && item.kind === 'REMARK' && !item.subjectId) {
        const access = await authorization({ schoolId, auth, filters: { sessionId: item.sessionId, classId: item.classId, studentId: item.studentId, toDate: item.evidencePeriod?.toDate ?? undefined } }); if (!access?.classTeacher) return denied;
      }
      const update = { status: action === 'APPROVE' ? 'APPROVED' : 'DISCARDED', reviewedBy: actorId, reviewedAt: new Date(), ...(text ? { reviewedText: text } : {}) };
      const updated = await AcademicInsight.findOneAndUpdate({ _id: insightId, schoolId, status: 'DRAFT' }, { $set: update }, { new: true, runValidators: true }).lean();
      if (!updated) return conflict('INSIGHT_NOT_REVIEWABLE');
      await AuditEvent.create({ schoolId, actorId, action: action === 'APPROVE' ? 'INSIGHT_APPROVED' : 'INSIGHT_DISCARDED', entityType: 'ACADEMIC_INSIGHT', entityId: updated._id });
      return serialise(updated);
    },
  };
}
