import { ApiError } from '../services/apiClient.js';
import { syntheticSchoolIds as ids } from './schoolMock.js';

const makeId = (number) => number.toString(16).padStart(24, '0');
const students = Array.from({ length: 12 }, (_, index) => ({
  _id: makeId(206 + index),
  name: `Synthetic Student ${String(index + 1).padStart(2, '0')}`,
  admissionId: `SYN-STU-${index + 1}`,
}));
let exams;
let marksByExam;
let reports;
let insights;
let sequence;
const fail = (status, code, message) => {
  throw new ApiError({ status, code, message });
};
const clone = (value) => structuredClone(value);
const paginate = (items, query) => {
  const page = Number(query.get('page') || 1);
  const limit = Number(query.get('limit') || 20);
  return { items: items.slice((page - 1) * limit, page * limit), total: items.length, page, limit };
};

export function resetAcademicMock() {
  sequence = 700;
  exams = [
    {
      _id: '000000000000000000000207',
      schoolId: 'demo-school-a',
      name: 'Synthetic Term Examination',
      sessionId: ids.session,
      status: 'DRAFT',
      version: 0,
      resultRevision: 0,
      classConfigs: [
        {
          classId: ids.class,
          subjects: [{ subjectId: ids.subject, maxMarks: 100, examDate: '2026-12-10' }],
        },
      ],
    },
  ];
  marksByExam = {};
  reports = [];
  insights = [];
}
resetAcademicMock();

export async function academicMockRequest(path, options = {}, user) {
  if (!['SCHOOL_ADMIN', 'TEACHER'].includes(user.role))
    fail(403, 'FORBIDDEN', 'You do not have access to this workspace.');
  const url = new URL(path, 'http://synthetic.local');
  const query = url.searchParams;
  const method = options.method || 'GET';
  const pathname = url.pathname;
  if (pathname.startsWith('/examinations')) {
    if (method === 'GET' && /^\/examinations\/?$/.test(pathname)) {
      let values = exams.filter(
        (exam) => !query.get('status') || exam.status === query.get('status'),
      );
      if (query.get('sessionId'))
        values = values.filter((exam) => exam.sessionId === query.get('sessionId'));
      if (query.get('classId'))
        values = values.filter((exam) =>
          exam.classConfigs.some((item) => item.classId === query.get('classId')),
        );
      if (query.get('search'))
        values = values.filter((exam) =>
          exam.name.toLowerCase().includes(query.get('search').toLowerCase()),
        );
      return clone(paginate(values, query));
    }
    if (method === 'POST' && pathname === '/examinations/') {
      if (user.role !== 'SCHOOL_ADMIN')
        fail(403, 'FORBIDDEN', 'Only School Admin can create examinations.');
      const created = {
        ...clone(options.body),
        _id: makeId(++sequence),
        schoolId: user.schoolId,
        status: 'DRAFT',
        version: 0,
        resultRevision: 0,
      };
      exams.unshift(created);
      return clone(created);
    }
    const examId = pathname.split('/')[2];
    const exam = exams.find((row) => row._id === examId);
    const marks = (marksByExam[examId] ??= {});
    if (!exam) fail(404, 'NOT_FOUND', 'Record not found.');
    if (method === 'GET' && pathname === `/examinations/${examId}`) return clone(exam);
    if (method === 'PATCH' && pathname === `/examinations/${examId}`) {
      if (user.role !== 'SCHOOL_ADMIN')
        fail(403, 'FORBIDDEN', 'Only School Admin can edit examinations.');
      if (exam.status !== 'DRAFT' || options.body.expectedVersion !== exam.version)
        fail(409, 'VERSION_CONFLICT', 'Reload the examination and try again.');
      Object.assign(exam, options.body);
      delete exam.expectedVersion;
      exam.version += 1;
      return clone(exam);
    }
    if (method === 'PATCH' && pathname === `/examinations/${examId}/status`) {
      if (user.role !== 'SCHOOL_ADMIN')
        fail(403, 'FORBIDDEN', 'Only School Admin can change examination status.');
      const next = options.body.status;
      const valid =
        (exam.status === 'DRAFT' && next === 'OPEN') ||
        (exam.status === 'OPEN' && next === 'REVIEW') ||
        (exam.status === 'REVIEW' && next === 'FINALIZED') ||
        (exam.status === 'FINALIZED' && next === 'REVIEW' && options.body.reason);
      if (!valid || options.body.expectedVersion !== exam.version)
        fail(409, 'INVALID_TRANSITION', 'The examination change is not allowed.');
      if (
        next === 'FINALIZED' &&
        students.some((student) => marks[student._id]?.status !== 'SUBMITTED')
      )
        fail(
          409,
          'INCOMPLETE_RESULTS',
          'Submit marks for every eligible student before finalizing.',
        );
      exam.status = next;
      exam.version += 1;
      if (next === 'FINALIZED') exam.resultRevision += 1;
      return clone(exam);
    }
    if (method === 'POST' && pathname === `/examinations/${examId}/reopen`) {
      if (user.role !== 'SCHOOL_ADMIN')
        fail(403, 'FORBIDDEN', 'Only School Admin can reopen an examination.');
      if (exam.status !== 'REVIEW' || !options.body.reason)
        fail(409, 'INVALID_TRANSITION', 'A review examination and reason are required.');
      exam.status = 'OPEN';
      exam.version += 1;
      return clone(exam);
    }
    if (method === 'GET' && pathname === `/examinations/${examId}/roster`) {
      if (
        query.get('classId') !== ids.class ||
        query.get('subjectId') !== ids.subject ||
        query.get('sessionId') !== ids.session
      )
        fail(403, 'FORBIDDEN', 'You do not have access to this class or subject.');
      return {
        examination: clone(exam),
        classConfig: clone(exam.classConfigs[0]),
        subjectConfig: clone(exam.classConfigs[0].subjects[0]),
        roster: clone(
          students.map((student, index) => ({
            student,
            enrollment: { _id: makeId(300 + index), rollNumber: String(index + 1) },
            mark: marks[student._id] || null,
          })),
        ),
      };
    }
    if (method === 'PUT' && pathname === `/examinations/${examId}/marks`) {
      if (exam.status !== 'OPEN') fail(409, 'INVALID_TRANSITION', 'Examination is not open.');
      const body = options.body;
      for (const row of body.marks) {
        const prior = marks[row.studentId];
        if (
          row.score > exam.classConfigs[0].subjects[0].maxMarks ||
          row.expectedVersion !== (prior?.version || 0) ||
          (row.absent && row.score !== 0)
        )
          fail(409, 'VERSION_CONFLICT', 'A score is invalid or has changed.');
      }
      for (const row of body.marks)
        marks[row.studentId] = {
          _id: marks[row.studentId]?._id || makeId(++sequence),
          ...row,
          absence: row.absent,
          version: (marks[row.studentId]?.version || 0) + 1,
          status: row.submit ? 'SUBMITTED' : 'DRAFT',
        };
      exam.version += 1;
      return { marks: clone(Object.values(marks)) };
    }
    if (method === 'POST' && /^\/examinations\/.+\/marks\/.+\/corrections$/.test(pathname)) {
      if (user.role !== 'SCHOOL_ADMIN')
        fail(403, 'FORBIDDEN', 'Only School Admin can correct submitted marks.');
      const markId = pathname.split('/')[4];
      const mark = Object.values(marks).find((row) => row._id === markId);
      if (
        !mark ||
        !options.body.reason ||
        mark.version !== options.body.expectedVersion ||
        !['OPEN', 'REVIEW'].includes(exam.status)
      )
        fail(409, 'VERSION_CONFLICT', 'The mark cannot be corrected.');
      Object.assign(mark, {
        score: options.body.score,
        absence: options.body.absent,
        version: mark.version + 1,
        status: 'SUBMITTED',
      });
      return clone(mark);
    }
    if (method === 'GET' && pathname === `/examinations/${examId}/results`)
      return clone(results(exam));
  }
  if (pathname.startsWith('/analytics/')) {
    if (
      !query.get('classId') ||
      query.get('classId') !== ids.class ||
      query.get('sessionId') !== ids.session
    )
      fail(403, 'FORBIDDEN', 'Choose an authorized synthetic class.');
    return {
      scope: {
        sessionId: ids.session,
        classId: ids.class,
        subjectId: query.get('subjectId') || null,
      },
      attendance: {
        present: 10,
        marked: 12,
        rate: 83.33,
        trend: [{ date: '2026-12-01', present: 10, marked: 12, rate: 83.33 }],
      },
      examinations: exams.map((exam) => ({
        examId: exam._id,
        examination: exam.name,
        status: exam.status,
        provisional: exam.status !== 'FINALIZED',
        markEntries: Object.values(marksByExam).reduce(
          (total, rows) => total + Object.keys(rows).length,
          0,
        ),
        percentage: null,
      })),
      subjects: [
        {
          subjectId: ids.subject,
          subjectName: 'Synthetic Mathematics',
          markEntries: Object.values(marksByExam).reduce(
            (total, rows) => total + Object.keys(rows).length,
            0,
          ),
          averagePercentage: null,
        },
      ],
      indicators: { thresholdsApplied: false },
    };
  }
  if (pathname.startsWith('/report-cards')) return reportRequest(pathname, method, options, user);
  if (pathname.startsWith('/insights')) return insightRequest(pathname, method, options);
  fail(404, 'NOT_FOUND', 'This synthetic academic workflow is not implemented.');
}

function results(exam) {
  const marks = marksByExam[exam._id] || {};
  const subject = exam.classConfigs[0].subjects[0];
  const rows = students.map((student) => {
    const mark = marks[student._id];
    const complete = mark?.status === 'SUBMITTED';
    const score = mark?.score ?? null;
    return {
      student,
      subjects: [
        {
          subjectId: subject.subjectId,
          score,
          absence: Boolean(mark?.absence),
          maxMarks: subject.maxMarks,
          status: mark?.status || 'MISSING',
          complete,
          percentage: complete ? Number(((score / subject.maxMarks) * 100).toFixed(2)) : null,
          grade: null,
          passStatus: complete ? 'PASS' : 'INCOMPLETE',
        },
      ],
      complete,
      totals: {
        obtained: score ?? 0,
        maximum: subject.maxMarks,
        percentage: complete ? Number(((score / subject.maxMarks) * 100).toFixed(2)) : null,
      },
      grade: null,
      passStatus: complete ? 'PASS' : 'INCOMPLETE',
    };
  });
  return {
    examination: clone(exam),
    items: [{ classId: ids.class, restricted: false, results: rows }],
    summary: {
      classes: 1,
      students: rows.length,
      complete: rows.filter((row) => row.complete).length,
      incomplete: rows.filter((row) => !row.complete).length,
      restricted: false,
    },
  };
}
function reportRequest(path, method, options, user) {
  const body = options.body || {};
  if (method === 'GET' && /^\/report-cards\/?$/.test(path))
    return { items: clone(reports), total: reports.length, page: 1, limit: 50 };
  if (
    method === 'POST' &&
    (path === '/report-cards/drafts' || path === '/report-cards/drafts/pdf')
  ) {
    const exam = exams.find((row) => row._id === body.examId);
    const student = students.find((row) => row._id === body.studentId);
    if (!exam || !student || body.classId !== ids.class)
      fail(404, 'NOT_FOUND', 'Record not found.');
    if (path.endsWith('/pdf')) return samplePdf('Draft');
    const result = results(exam).items[0].results.find((row) => row.student._id === body.studentId);
    if (!result) fail(404, 'NOT_FOUND', 'Student result not found.');
    return {
      report: {
        school: { name: 'Synthetic School' },
        student: { id: student._id, name: student.name, admissionId: student.admissionId },
        session: { id: ids.session, name: 'Synthetic Session' },
        class: { id: ids.class, grade: '10', section: 'A' },
        examination: { id: exam._id, name: exam.name, status: exam.status },
        subjects: result.subjects,
        totals: result.totals,
        complete: result.complete,
        grade: null,
        passStatus: result.passStatus,
        attendance: { present: 10, marked: 12, rate: 83.33 },
        remark: null,
        policyVersion: 'synthetic-only',
      },
    };
  }
  if (method === 'POST' && path === '/report-cards/drafts/class') {
    const items = students.map(
      (student) =>
        reportRequest(
          '/report-cards/drafts',
          method,
          { body: { ...body, studentId: student._id } },
          user,
        ).report,
    );
    return { examination: items[0].examination, items };
  }
  if (method === 'POST' && path === '/report-cards/drafts/issue') {
    if (user.role !== 'SCHOOL_ADMIN')
      fail(403, 'FORBIDDEN', 'Only School Admin can issue report cards.');
    const { report: draft } = reportRequest('/report-cards/drafts', method, options, user);
    if (draft.examination.status !== 'FINALIZED' || !draft.complete)
      fail(409, 'INCOMPLETE_RESULTS', 'Finalize complete results before issuing a report card.');
    if (
      reports.some(
        (row) =>
          row.examId === body.examId && row.studentId === body.studentId && row.status === 'ISSUED',
      )
    )
      fail(409, 'REPORT_CARD_ALREADY_ISSUED', 'An official card has already been issued.');
    const report = {
      _id: makeId(++sequence),
      ...body,
      status: 'ISSUED',
      issuedAt: new Date().toISOString(),
      snapshot: clone(draft),
      version: 1,
    };
    reports.unshift(report);
    return { reportCard: clone(report) };
  }
  const reportId = path.split('/')[2];
  const report = reports.find((row) => row._id === reportId);
  if (path.endsWith('/pdf') && method === 'GET' && report) return samplePdf('Issued');
  if (method === 'GET' && report) return { reportCard: clone(report) };
  fail(404, 'NOT_FOUND', 'Report card not found.');
}
function insightRequest(path, method, options) {
  const body = options.body || {};
  if (method === 'GET' && /^\/insights\/?$/.test(path))
    return { items: clone(insights), total: insights.length, page: 1, limit: 50 };
  if (method === 'GET' && path.startsWith('/insights/')) {
    const row = insights.find((item) => item._id === path.split('/')[2]);
    if (row) return { insight: clone(row) };
  }
  if (method === 'POST' && path === '/insights/generate')
    return { status: 'RULES_ONLY_AI_DISABLED', items: [] };
  if (method === 'POST' && path === '/insights/manual-remarks') {
    const row = {
      _id: makeId(++sequence),
      schoolId: 'demo-school-a',
      sessionId: body.sessionId,
      classId: body.classId,
      studentId: body.studentId,
      subjectId: body.subjectId || null,
      kind: 'REMARK',
      source: 'MANUAL',
      status: 'DRAFT',
      draftText: body.text,
      indicators: {},
    };
    insights.unshift(row);
    return { insight: clone(row) };
  }
  if (method === 'PATCH' && path.endsWith('/review')) {
    const row = insights.find((item) => item._id === path.split('/')[2]);
    if (row && row.status === 'DRAFT') {
      row.status = body.action === 'APPROVE' ? 'APPROVED' : 'DISCARDED';
      row.reviewedText = body.text || null;
      return { insight: clone(row) };
    }
  }
  fail(404, 'NOT_FOUND', 'Insight not found.');
}

// ASCII-only synthetic download fixture. Production PDFs are streamed by the backend.
function samplePdf(kind) {
  const stream = `BT /F1 14 Tf 30 100 Td (Synthetic ${kind} report card sample) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 150] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return String(offset).padStart(10, '0') + ' 00000 n ';
  });
  const start = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.join('\n')}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return new Blob([pdf], { type: 'application/pdf' });
}
