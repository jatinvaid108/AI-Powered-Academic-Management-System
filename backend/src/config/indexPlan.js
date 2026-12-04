import { DemoRequest } from '../modules/demoRequests/demoRequest.model.js';
import { School } from '../modules/schools/school.model.js';
import { User } from '../modules/users/user.model.js';
import { AuthToken } from '../modules/auth/authToken.model.js';
import { AuthSession } from '../modules/auth/authSession.model.js';
import { AuditEvent } from '../modules/audit/auditEvent.model.js';
import { AcademicSession } from '../modules/academic/academicSession.model.js';
import { AcademicClass } from '../modules/academic/class.model.js';
import { Subject } from '../modules/academic/subject.model.js';
import { TeacherAssignment } from '../modules/academic/teacherAssignment.model.js';
import { Student } from '../modules/students/student.model.js';
import { Enrollment } from '../modules/students/enrollment.model.js';
import { AttendanceRegister } from '../modules/attendance/attendanceRegister.model.js';
import { AttendanceRecord } from '../modules/attendance/attendanceRecord.model.js';
import { Examination } from '../modules/examinations/examination.model.js';
import { Mark } from '../modules/examinations/mark.model.js';
import { ReportCard } from '../modules/reportCards/reportCard.model.js';
import { AcademicInsight } from '../modules/insights/academicInsight.model.js';

export function indexPlan() {
  return [DemoRequest, School, User, AuthToken, AuthSession, AuditEvent, AcademicSession, AcademicClass, Subject, TeacherAssignment, Student, Enrollment, AttendanceRegister, AttendanceRecord, Examination, Mark, ReportCard, AcademicInsight].flatMap((model) => model.schema.indexes().map(([key, options]) => ({ collection: model.collection.collectionName, key, options })));
}
