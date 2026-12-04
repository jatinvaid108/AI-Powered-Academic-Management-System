# Classwise — Database Design

> Project: AI-Powered Academic Management System for Small Educational Institutions  
> Audience: Developers and AI coding agents (Codex, Claude Code, etc.)  
> Scope: Three-role MVP, multi-tenant MERN application  
> Status: Design specification; not implemented or provisioned. Schema decisions below are proposed implementation defaults unless explicitly required.  
> Revision: 2026-12-04

## 1. Purpose and source of truth

This document defines the MongoDB data model, collection names, fields, relationships, indexes, authorization boundaries, integrity rules and lifecycle expectations for Classwise. It is a design handoff, not executable Mongoose code, API contracts, or a deployment script.

Read these together:

- [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md): project purpose and high-level scope.
- [FEATURES.md](FEATURES.md): latest functional requirements, role permissions and academic workflows. It supersedes earlier four-role MVP statements.
- [TECH_STACK.md](TECH_STACK.md): MERN, Mongoose, JWT, bcrypt, PDFKit, server-side LLM integration and supporting technologies. Atlas was previously a candidate; the planned hosted database in this design is Atlas M0, subject to setup and owner approval of any paid upgrade.
- [FRONTEND_DESIGN_SPEC.md](FRONTEND_DESIGN_SPEC.md): UI reference; visual mockups do not authorize additional data collection or functionality.
- `DEPLOYMENT.md` (planned): hosting, network access, environments, secret management, backup schedule and operational limits.

**Required scope:** Super Admin, School Admin and Teacher are the only authenticated roles in the MVP. Students are academic records, not login accounts. A teacher must be able to select an assigned student, view authorized subject marks and attendance, enter permitted marks, and generate a report card if authorized. The independent student portal is deferred. Do not build a full student information system, payment, payroll, timetable, parent portal, vector database or LMS.

## 2. Database technology and cost

| Item | Proposed selection |
| --- | --- |
| Database | MongoDB (document-oriented NoSQL) |
| Hosted service | MongoDB Atlas Free cluster (M0) |
| ODM | Mongoose, compatible with the selected Node/MongoDB versions |
| Architecture | One shared logical database with tenant-scoped collections |
| Database names | `classwise_dev`, `classwise_test`, `classwise_demo` (examples; separate credentials and isolated data) |
| Connection | Backend-only `MONGODB_URI`; TLS for Atlas |
| Primary identifier | MongoDB ObjectId (`_id`) |
| Target service fee | ₹0 for development and synthetic-data demonstration, within free limits |

Atlas Free clusters have 512 MB of combined data/index storage, limited throughput (pricing documentation lists up to 100 operations per second), limited sort memory (32 MB), and may pause after prolonged inactivity. Verify actual regional availability and quotas in the Atlas console before setup. Do not enable paid backup subscriptions, Flex/Dedicated clusters or other add-ons without approval. Use manual encrypted backups and restore tests where appropriate; free service is not a production SLA. Atlas backup features for M0 are limited, and an optional paid private-preview backup feature may be offered; do not rely on it for zero-cost operation.

Use a local MongoDB test replica set or isolated suitable Atlas development environment when integration tests require transactions. Do not point automated tests or seed scripts at a school production database. A MongoDB Atlas account, project, cluster, credentials and networking have not been created by this document.

## 3. Multi-tenancy and design conventions

### 3.1 Ownership

A school is a tenant. Each school-owned document must contain a required immutable `schoolId: ObjectId` referring to `schools._id`. Derive it from verified staff identity; never trust a request body, URL or JWT decoded without validation. The server must verify current user/school status and permissions. Shared collections are logically isolated by enforced queries, not by Atlas automatically. Atlas database credentials are not a substitute for application-level isolation.

`schools`, Super Admin accounts and `demoRequests` are platform-level. `users` and `auditEvents` contain both platform and school-owned documents, with explicit ownership rules. `authTokens` inherit ownership from their associated user; never accept arbitrary owner IDs from clients. No tenant deletion cascades by default.

### 3.2 Conventions

- Use camelCase field names and explicit collection names below, rather than relying on Mongoose pluralization. Use ObjectId references and BSON Date for UTC instants (`createdAt`, `updatedAt`, etc.).
- Use `YYYY-MM-DD` strings for school-local calendar dates (`dateKey`, enrollment effective dates, session dates), validated as real Gregorian dates. Use the school's approved IANA timezone for converting instants; timezone is a school configuration decision, not hard-coded from a user's browser. Date intervals use inclusive start and exclusive end, unless explicitly specified.
- Enable timestamps on mutable documents; use immutable created/issued timestamps on append-only records. Audit actor IDs refer to `users`. Actor references may point to a platform actor only for platform administration, not routine academic writes.
- Required fields are marked **R**, optional **O**, conditional **C**. `ID` = ObjectId; `str` = bounded trimmed string; `date` = BSON Date; `day` = calendar date string; `int` = integer; `bool` = boolean; `decimal` = exact decimal representation (proposed BSON Decimal128 for marks; serialize as strings at API boundaries and use tested decimal arithmetic in backend). Never perform official arithmetic through JavaScript binary floating point without an approved exact rounding policy.
- All status values below are proposed enums reflecting the feature workflows. Reject unknown status transitions. Reject unknown write fields; allowlist validated input and use server-generated protected fields.
- Default identifiers are immutable and never reused; canonicalize user-facing identifiers with trimmed/case-normalized keys where uniqueness is required, preserving display text separately. Do not silently merge distinct schools or people.
- References are not automatic foreign keys in MongoDB. Every write must validate referenced records, tenant, session and academic context. Do not use unbounded embedded arrays; embed bounded configuration/snapshots where immutable context is useful, reference growing academic records.
- MongoDB unique indexes are necessary for race-safe identity constraints; Mongoose `unique` is not a validation rule. Catch duplicate-key errors and return safe conflict responses. Mongoose update validation is not sufficient on its own for cross-field and cross-document constraints.

## 4. Collection inventory

The proposed base design has 15 collections; the sixteenth is conditional on the authentication design. Avoid creating collections until their corresponding module is implemented.

| Collection | Ownership | Purpose |
| --- | --- | --- |
| `schools` | Platform | Institution identity, status and settings |
| `users` | Mixed | Three staff/platform roles, login credentials and account status |
| `academicSessions` | School | Academic years, dates and lifecycle |
| `classes` | School | Session-specific grade and section |
| `subjects` | School | Subjects and class-subject mappings via class configuration |
| `teacherAssignments` | School | Teacher/class/subject permissions |
| `students` | School | Minimal student identity, no credentials |
| `enrollments` | School | Student membership in class and session, with history |
| `attendanceRegisters` | School | Class/day attendance workflow and completion |
| `attendanceRecords` | School | Individual daily attendance entries |
| `examinations` | School | Exam/class/subject configuration and entry lifecycle |
| `marks` | School | Individual subject scores |
| `reportCards` | School | Versioned issued report snapshots and approved remarks |
| `demoRequests` | Platform | Public demo inquiries |
| `auditEvents` | Mixed | Important security and academic changes |
| `authTokens` | Mixed, conditional | Hashed activation/reset and optionally refresh-token records |

AI drafts use one additional, separate collection `academicInsights` when the AI module is enabled. Thus there are **15 base collections, 16 with AI, up to 17 including optional token persistence**. No separate results collection, teacher profile collection, analytics warehouse, or PDF binary collection is needed initially. Teacher profile fields live on `users`; computed results/analytics derive from marks and attendance, and official snapshots are stored on `reportCards`.

## 5. Relationship map

```mermaid
erDiagram
    SCHOOLS ||--o{ USERS : employs
    SCHOOLS ||--o{ ACADEMIC_SESSIONS : defines
    SCHOOLS ||--o{ STUDENTS : registers
    SCHOOLS ||--o{ SUBJECTS : offers
    ACADEMIC_SESSIONS ||--o{ CLASSES : contains
    CLASSES }o--o{ SUBJECTS : configures
    USERS ||--o{ TEACHER_ASSIGNMENTS : receives
    CLASSES ||--o{ TEACHER_ASSIGNMENTS : authorizes
    STUDENTS ||--o{ ENROLLMENTS : has
    CLASSES ||--o{ ENROLLMENTS : contains
    CLASSES ||--o{ ATTENDANCE_REGISTERS : has
    ATTENDANCE_REGISTERS ||--o{ ATTENDANCE_RECORDS : contains
    ENROLLMENTS ||--o{ ATTENDANCE_RECORDS : recorded_for
    ACADEMIC_SESSIONS ||--o{ EXAMINATIONS : schedules
    EXAMINATIONS ||--o{ MARKS : contains
    ENROLLMENTS ||--o{ MARKS : earns
    SUBJECTS ||--o{ MARKS : assessed_in
    EXAMINATIONS ||--o{ REPORT_CARDS : issues
    ENROLLMENTS ||--o{ REPORT_CARDS : receives
    ENROLLMENTS ||--o{ ACADEMIC_INSIGHTS : may_have
    USERS ||--o{ AUTH_TOKENS : owns
```

Diagram is conceptual, not a set of automatic database joins. Super Admin users have no school; insights may instead target a class or school, and auth tokens are conditional. Exam-to-class applicability and class-to-subject membership are represented by bounded configuration arrays. All academic edges must be same-tenant and same-session where applicable.

## 6. Platform and staff collections

### 6.1 `schools`

| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| `_id` | ID | R | Primary key |
| `schoolCode` | str | R | Platform-generated unique institution key; format open |
| `name` | str | R | Display name |
| `contactEmail` | str | O | Operational contact, not a login identifier |
| `contactName` | str | O | Collect only if necessary |
| `status` | enum | R | `ACTIVE`, `SUSPENDED` |
| `timezone` | str | C | Valid IANA zone required before attendance/date-dependent actions |
| `statusChangedAt`, `statusChangedBy` | date, ID | C | Set when status changes |
| `createdAt`, `updatedAt` | date | R | Timestamps |

Indexes: unique `{schoolCode:1}`; `{status:1}` for platform list if needed. Do not require unique institution names. Optional branding or signatures require explicit supplied assets and storage decisions. Suspension retains historical data and blocks protected access for associated users, including existing sessions. Super Admin registers institutions; no public self-service signup.

### 6.2 `users`

| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| `_id` | ID | R | Staff/platform account ID |
| `schoolId` | ID or null | C | Required for School Admin/Teacher, null for Super Admin |
| `role` | enum | R | `SUPER_ADMIN`, `SCHOOL_ADMIN`, `TEACHER` only |
| `name` | str | R | Staff display name |
| `email`, `emailKey` | str | R | Login email and normalized comparison key |
| `passwordHash` | str | C | bcrypt hash; absent for pending activation; never returned |
| `status` | enum | R | `INVITED`, `ACTIVE`, `DISABLED` |
| `authVersion` | int | R | Proposed revocation/version counter, starts at 0 |
| `lastLoginAt` | date | O | Basic usage indicator; not a detailed tracking system |
| `createdBy` | ID | C | Actor for provisioned accounts; bootstrap exception |
| `createdAt`, `updatedAt` | date | R | Timestamps |

Unique `{emailKey:1}` is the proposed default because common login contains email/password but no school selector. One account belongs to one school and one role in MVP. If multi-school employment or shared login emails become necessary, revisit identity/membership design before enabling them; do not weaken uniqueness without defining login disambiguation. Secondary `{schoolId:1,role:1,status:1}` for school staff management. School Admin creates teachers, Super Admin creates school admins; no self-assigned roles. Disabled account cannot sign in or act on an old token. Teacher deactivation preserves assignments for history and authored records. No `STUDENT` enum member or student password fields in MVP.

### 6.3 `demoRequests`

| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| `_id` | ID | R | Inquiry ID |
| `fullName`, `workEmail`, `institutionName`, `requesterRole` | str | R | Match actual Figma form |
| `schoolSizeRange`, `priorities` | str | O | Bounded text/approved option values |
| `status` | enum | R | Proposed `NEW`, `CONTACTED`, `CLOSED` |
| `handledBy`, `handledAt` | ID, date | O | Platform staff only |
| `submissionKey` | str | O | Server-validated idempotency key, if implemented |
| `createdAt`, `updatedAt` | date | R | Timestamps |

Index `{status:1,createdAt:-1}`; optional unique partial `{submissionKey:1}` for string values. Do not make work email globally unique; legitimate repeat requests are possible. No schoolId required, no student records, no automatic account creation. Form options and retention remain open. Protect public submission against spam and return confirmation only after successful persistence.

### 6.4 `authTokens` (conditional)

If activation/password reset or persistent refresh-session flow requires stored tokens, use `_id`, `userId` (ID R), `schoolId` (ID/null matching user), `purpose` (`ACTIVATION`, `PASSWORD_RESET`, optionally `REFRESH`), `tokenDigest` (str R, cryptographic digest of high-entropy opaque token, never raw token), `expiresAt` (date R), `consumedAt`/`revokedAt` (date O), `createdAt` (date R). For rotation, optional session-family identifier only after final security design. Index unique `{tokenDigest:1}`, `{userId:1,purpose:1}`, TTL `{expiresAt:1}` with `expireAfterSeconds:0`. TTL cleanup is asynchronous: always check expiry, purpose, revocation and consumption before use. Consume atomically in the same transaction as password/account changes when required. JWT signing keys remain in environment secrets, not database fields. Exact token transport/lifetime and refresh strategy are open; do not store sessions if not needed.

## 7. Academic structure and teacher access

### 7.1 `academicSessions`

Fields: `_id`, `schoolId` (ID R); `name` and `nameKey` (str R, e.g. `2026–27`); `startDate`, `endDateExclusive` (day R); `status` (`PLANNED`, `ACTIVE`, `CLOSED` R); timestamps. Unique `{schoolId:1,nameKey:1}`. **Confirmed MVP decision:** the partial unique `{schoolId:1,status:1}` index is required for `status: ACTIVE`, so a school has at most one active academic session. Historical closed and upcoming planned sessions may coexist. Check nonoverlapping dates where policy requires. Close rather than delete; read historical results after rollover. Session rollover, calendar and promotion policies are open.

### 7.2 `classes`

Fields: `_id`, `schoolId`, `sessionId` (ID R); `grade`, `section`, `gradeKey`, `sectionKey` (str R; normalized display values; use explicit canonical value for no section); `subjectIds` (bounded unique ID array R, default empty); `status` (`ACTIVE`, `ARCHIVED`); timestamps. Unique `{schoolId:1,sessionId:1,gradeKey:1,sectionKey:1}`; `{schoolId:1,sessionId:1,status:1}` if needed for active lists. Each class is a session-specific grade/section, not a permanent grade label. Subject membership must refer to active or historically valid same-school subjects. Do not remove configured subjects already used in exam/mark records without controlled amendment.

### 7.3 `subjects`

Fields: `_id`, `schoolId` (ID R); `name`, `nameKey` (str R); `code`, `codeKey` (str O); `status` (`ACTIVE`, `ARCHIVED` R); timestamps. Unique `{schoolId:1,nameKey:1}` proposed; optional unique partial `{schoolId:1,codeKey:1}` for string keys if codes enabled. Subject catalog is school-wide; class applicability lives in `classes.subjectIds`. Archive rather than deleting referenced subjects. Renames must not change historical issued report labels.

### 7.4 `teacherAssignments`

Fields: `_id`, `schoolId`, `sessionId`, `classId`, `teacherId` (ID R); `kind` (`CLASS`, `SUBJECT` R); `subjectId` (ID C: null for CLASS, required for SUBJECT); `startDate` (day R), `endDateExclusive` (day O); `status` (`ACTIVE`, `ENDED` R); `createdBy` (ID R); timestamps. Optional policy-specific flags should not be added until permissions approved. Class and subject responsibilities are permissions, not extra account roles.

Indexes: partial unique `{schoolId:1,sessionId:1,classId:1,teacherId:1,kind:1,subjectId:1}` for `status: ACTIVE` (store explicit null for CLASS); `{schoolId:1,teacherId:1,sessionId:1,status:1}` for teacher workspace; `{schoolId:1,classId:1,status:1}` for class assignment lookup. Service validates teacher role, active account, applicable subject and date ranges. Assignment overlap and number of class teachers are open; do not impose one teacher per class until approved. Historical records retain authors; ended assignments do not automatically grant ongoing access.

## 8. Student records and enrollment history

### 8.1 `students`

Fields: `_id`, `schoolId` (ID R); `admissionId`, `admissionKey`, `name` (str R); `status` (`ACTIVE`, `INACTIVE` R); `registeredDate` (day O); `createdBy` (ID R); timestamps. Unique `{schoolId:1,admissionKey:1}`. Optional bounded search index `{schoolId:1,status:1,name:1}` if justified. No password, email required for login, parent/medical/financial information or photo by default. Do not embed marks or attendance in this collection. Current class and roll number derive from enrollment; avoid duplicate mutable class fields. Staff-only profile can join authorized records using the student's ID. Admission identifiers are unique within school, not globally.

### 8.2 `enrollments`

Fields: `_id`, `schoolId`, `studentId`, `sessionId`, `classId` (ID R); `rollNumber`, `rollKey` (str O); `startDate` (day R), `endDateExclusive` (day O); `status` (`ACTIVE`, `ENDED` R); `endReason` (enum/str O, bounded and non-sensitive); `createdBy` (ID R); timestamps.

Indexes:

- Partial unique `{schoolId:1,studentId:1,sessionId:1}` for `status: ACTIVE`: proposed one current enrollment per session.
- Unique `{schoolId:1,studentId:1,sessionId:1,startDate:1}` prevents duplicate effective starts; `{schoolId:1,classId:1,startDate:1,endDateExclusive:1}` supports historical rosters.
- If roll numbers enabled, partial unique `{schoolId:1,sessionId:1,classId:1,rollKey:1}` with `status: ACTIVE` and `rollKey` string; absent optional roll is omitted. Historical roll reuse policy remains open.

Do not allow overlapping enrollment intervals for a student in a session. A unique index alone cannot enforce date-range overlap: serialize changes to a student/session (e.g. transactional update/version of the student record plus interval check) and revalidate. Proposed transfer workflow: end existing enrollment at effective date and create new one in a transaction; no in-place rewrite of historical class association. Preserve attendance and exam marks under the original enrollment, and use historical enrollment eligibility for the date/assessment. Date corrections and student transfers across schools are not automated. If exam spans a transfer, official result cohort/eligibility needs an approved rule; do not combine results silently.

## 9. Attendance data model

### 9.1 `attendanceRegisters`

Fields: `_id`, `schoolId`, `sessionId`, `classId` (ID R); `dateKey` (day R); `status` (`DRAFT`, `SUBMITTED`, optionally `LOCKED` after policy approval); `version` (int R, starts at 0); `createdBy`, `submittedBy` (ID R/C); `submittedAt` (date C); timestamps. Proposed bounded `expectedStudentIds` or `expectedEnrollmentIds` roster snapshot only if submission/history requires frozen eligibility; prefer deriving date-valid enrollments and freeze the approved roster at submission, with `expectedEnrollmentIds` (unique bounded ID array) to identify missing entries. No duplicate authoritative counters; compute counts from records.

Unique `{schoolId:1,sessionId:1,classId:1,dateKey:1}`; `{schoolId:1,sessionId:1,dateKey:1,status:1}` for dashboard queries. Date must be within session and not future per proposed policy; approved calendar determines school days. No per-period attendance in MVP.

### 9.2 `attendanceRecords`

Fields: `_id`, `schoolId`, `sessionId`, `classId`, `registerId`, `studentId`, `enrollmentId` (ID R); `dateKey` (day R); `status` (`PRESENT`, `ABSENT` R); `markedBy` (ID R), `markedAt` (date R); `updatedBy` (ID O); timestamps. IDs/date are server-derived from validated register and enrollment. Missing record = unmarked; never store blank as absent. Late/excused states require approved rules.

Indexes: unique `{schoolId:1,registerId:1,studentId:1}`; unique `{schoolId:1,sessionId:1,studentId:1,dateKey:1}` prevents double-counting daily attendance across class transfers under the one-daily-record MVP; `{schoolId:1,studentId:1,sessionId:1,dateKey:1}` is redundant with the latter for equality filters on school/session/student and need not be created; choose actual query order based on explain plans. `{schoolId:1,classId:1,dateKey:1}` for class trend only if needed.

Bulk save must validate the complete roster and authorized attendance responsibility, use idempotent keyed upserts, and distinguish partial saves from complete success. Use a transaction plus conditional register-version update when saving/submitting or correcting locked records, so concurrent submissions and edits cannot race. Reject records after lock unless approved authorized correction; audit old/new status, reason and actor/time. Submission requires all expected eligible students marked. Analytics distinguish zero present, no marked data and missing records. Proposed rate: present / eligible marked days × 100; no denominator → N/A. Calendar/eligibility rules, absence streaks, thresholds and corrections remain open. Do not treat unrecorded calendar dates as absences.

## 10. Examinations, marks and calculated results

### 10.1 `examinations`

Fields: `_id`, `schoolId`, `sessionId` (ID R); `name`, `nameKey` (str R); `status` (`DRAFT`, `OPEN`, `REVIEW`, `FINALIZED` R); `classConfigs` (bounded array R); `version` (int R); `resultRevision` (int R, starts at 0, increments for finalization/amendment cycle); `createdBy` (ID R), `finalizedBy`, `finalizedAt` (ID/date C); timestamps. Each classConfig contains `classId` (ID R) and bounded `subjects` array of `{subjectId, maxMarks: decimal, examDate: day O}`. Require distinct classes and subjects per config, same school/session, positive finite maxMarks, and class-subject applicability. Optional start/end dates only if required.

Proposed unique `{schoolId:1,sessionId:1,nameKey:1}` (one exam name per session with multiple class configs); revise if owner wants repeated same-name exams. `{schoolId:1,sessionId:1,status:1}` supports lists; consider `{schoolId:1,sessionId:1,'classConfigs.classId':1}` only after measuring. Do not index multiple independent arrays in one compound multikey index. Prevent max-mark and class applicability changes after marks exist except through an approved amendment/revalidation workflow. Official eligibility and roster date must be specified before finalization; do not treat current roster as historical exam roster.

### 10.2 `marks`

Fields: `_id`, `schoolId`, `sessionId`, `classId`, `examId`, `studentId`, `enrollmentId`, `subjectId` (ID R); `score` (decimal R); `maxMarksAtEntry` (decimal R, copied from validated exam configuration for audit); `enteredBy`, `updatedBy` (ID R/O); `version` (int R); timestamps. Under simple MVP, missing record means not entered, while score 0 is a valid recorded mark. Absence/exemption and decimal precision rules are open; do not substitute zero or invent status meanings. If approved, add a conditional `markStatus` and make score conditional, with corresponding validation/migration.

Indexes: unique `{schoolId:1,examId:1,studentId:1,subjectId:1}` (one mark per student/exam/subject under current policy); `{schoolId:1,examId:1,classId:1,subjectId:1}` for class entry grid; `{schoolId:1,studentId:1,sessionId:1,examId:1}` for student history. If transfer/retake rules require multiple attempts, revise uniqueness explicitly before enabling those flows. Do not create copies of a mark for different teachers or entry screens.

Write flow: validate role, teacher assignment and exam `OPEN` state; verify student's enrollment in eligible class and configured subject; require 0 ≤ score ≤ maxMarks, valid precision, and matching current configuration. Upsert through same service for student detail and marks-entry grid. Protect concurrent edits with version checks; reject stale updates. Gate all mutations through a conditional exam-state/version update inside the same transaction when finalization or configuration might race. Bulk write atomicity or per-row outcomes must be explicit; never claim full success after partial failure. Finalize only complete approved eligible results under confirmed policy; record finalization/reopen events and actor/reason. Closed sessions read-only by default. No silent changes to finalized marks.

### 10.3 Results: computed view, not redundant collection

Read results from `marks` and exam configuration, scoped to the enrollment and authorized subjects. Compute earned sum, applicable maximum sum, percentage = earned/max × 100 (proposed points-based policy) using exact decimal arithmetic; missing input remains incomplete; zero denominator is N/A. Grade bands, pass criteria, subject weights, rounding, absence policy and official eligibility remain open. Do not calculate official grades until configured. No rank by default. An official report snapshot captures the exact approved values and policy version; raw marks remain authoritative. If a future cached `results` collection is justified by measured scale, specify invalidation, revision and reconciliation before introducing it.

## 11. Report cards and PDF generation

### 11.1 `reportCards`

Store immutable issued academic snapshots, not PDF binaries. Draft previews derive from current data and can be generated on demand; human-reviewed remarks may be persisted in `academicInsights`. A draft PDF must be visibly labeled and never masquerade as official.

| Field | Type | Req | Notes |
| --- | --- | --- | --- |
| `_id`, `schoolId`, `sessionId`, `examId`, `studentId`, `enrollmentId`, `classId` | ID | R | Valid same-school academic context |
| `version` | int | R | Sequential version per student/exam |
| `resultRevision` | int | R | Exam revision used to issue |
| `status` | enum | R | `ISSUED`, `SUPERSEDED`, `VOID` |
| `snapshot` | object | R | Immutable report content (below) |
| `issuedBy`, `issuedAt` | ID/date | R | Authorized School Admin under proposed policy |
| `supersededBy`, `supersededAt` | ID/date | C | Replacement link/time |
| `voidReason` | str | C | Required if voided |
| `templateVersion` | str | R | PDF layout version, not executable content |

Snapshot: school display identity; minimal student name/admission/roll; session/class/section and exam labels; bounded subject array of `{subjectId, subjectName, score, maxMarks, grade?}`; earned/max totals, percentage, optional grade/pass status if approved, policy identifier/version or immutable rules used; attendance period/start/end, eligible marked and present counts and calculated rate or null; optional approved remark text, reviewer ID/date and source insight ID if relevant. No passwords, external provider responses, raw attendance logs, full student profile or unnecessary private data. Preserve labels even if names later change. Include approval evidence and exact source revision. Grade policy not yet chosen; don't issue an official report that falsely represents an unconfigured grade.

Indexes: unique `{schoolId:1,examId:1,studentId:1,version:1}`; partial unique `{schoolId:1,examId:1,studentId:1}` filtered to `status: ISSUED`; `{schoolId:1,studentId:1,sessionId:1,issuedAt:-1}`. Issue in transaction: verify finalized exam and current revision, revalidate completeness and approved remark freshness, update previous current snapshot to superseded/void, insert new immutable snapshot; serialize with exam-state writes and handle duplicate conflicts. Never mutate the old snapshot. Reopening an exam must invalidate affected currently issued snapshots (or mark them void with a reason) before presenting any report as current; define batch/atomic correction workflow appropriate to class size. Old snapshots remain restricted historical records. No public file links.

PDFKit streams PDFs from server-authorized snapshots or labeled draft data. Recheck tenant, class-level report permissions and current status on every generation/download; subject-only teachers cannot obtain complete reports. Storing content snapshots means the factual report is reproducible, not necessarily byte-identical PDF rendering; if exact issued-file preservation becomes required, approve a storage and template-asset retention policy. No GridFS, base64 PDFs in MongoDB, or paid file storage in MVP. Record audit event for official issue/reissue and sensitive export if required by policy.

## 12. AI insights and academic analytics

### 12.1 `academicInsights` (AI module)

Fields: `_id`, `schoolId`, `sessionId` (ID R); `scopeType` (`STUDENT`, `CLASS`, `SCHOOL`); `studentId`, `enrollmentId`, `classId`, `subjectId`, `examId` (ID C according to scope); `kind` (`ATTENDANCE_CONCERN`, `PERFORMANCE_TREND`, `REMARK`, `OVERVIEW`); `evidencePeriod` (bounded date range/exam identifiers); `indicators` (strict typed bounded numeric evidence: present/marked counts, percentages, comparable score changes etc., not arbitrary raw records); `ruleVersion`, `inputFingerprint` (str R); `sourceRevisions` (bounded references/version identifiers sufficient to recheck freshness); `provider`, `model`, `promptVersion` (str O if generated); `draftText` (bounded str O); `reviewedText` (bounded str O); `status` (`DRAFT`, `APPROVED`, `DISCARDED`, `STALE` R); `generatedBy`, `reviewedBy` (ID R/C); `reviewedAt` (date C); timestamps.

Use compound `{schoolId:1,sessionId:1,scopeType:1,status:1,createdAt:-1}` for insights list; `{schoolId:1,studentId:1,sessionId:1,createdAt:-1}` for student history. Optional deduplication by deterministic fingerprint of tenant + exact scope + source inputs + rules + prompt/model versions; if caching is enabled, use a separately approved unique partial key and avoid overwriting previously reviewed remarks. No need to persist failed provider requests or full prompts. Conditional schema validates scope and prohibits cross-tenant sources. A class-wide summary cannot expose subject records to unauthorized subject-only teachers. Store human-authored remarks here with provenance (`source: MANUAL` vs `AI` if adopted) and require explicit review for official use. No automated approval.

Pipeline: authorize → calculate evidence using stored records → apply approved deterministic rules → send minimum de-identified figures to approved LLM adapter → validate response → save draft → human review. Use synthetic fixtures only for external free-tier AI demonstrations. Do not send IDs, names, institution identity, raw records or secrets. Stored internal insights remain sensitive even if provider input is de-identified. Revalidate current evidence and fingerprint before approval/report issue; changed marks, attendance or policy make a draft stale; use a fresh authorized review instead of silently reusing it. Provider failure does not block attendance, marks or PDF generation; manual remark or no remark is valid. Exact thresholds, retention, provider and prompt contracts are open.

### 12.2 Analytics and dashboard metrics

Compute aggregates in the backend from indexed, scoped collections. School Admin sees own school/session; Teacher sees only authorized class/subject scope; Super Admin sees platform aggregates (counts of schools/accounts, school status) without raw student records. Start aggregation with authorized tenant/session match; scope lookups/populates to both tenant and relevant references; validate date ranges and restrict projections. Define metric semantics (eligible roster, marked days, finalized vs draft, missing values). Use no separate cache/warehouse until measured; avoid storing per-page dashboard duplicates. If needed, introduce bounded cache with tenant/permission-sensitive keys, invalidation and no cross-tenant reuse.

## 13. Audit, security and lifecycle

### 13.1 `auditEvents`

Fields: `_id` (ID R), `schoolId` (ID C or null for platform event), `actorId` (ID R or explicitly classified system actor), `action` (allowlisted str R), `entityType` (enum R), `entityId` (ID R), `occurredAt` (date R), `reason` (bounded str C for corrections/reopen/suspension), `changes` (bounded allowlisted before/after fields O), `requestId` (str O). Index `{schoolId:1,occurredAt:-1}`, `{schoolId:1,entityType:1,entityId:1,occurredAt:-1}`. Append-only in application; no ordinary update/delete. Platform school-status changes can carry target schoolId with explicit platform actor and separate event authorization. Events include school/admin/teacher status, assignment changes, attendance correction, exam reopening/finalization and report issue/void. Record relevant academic edits with minimal change detail, not full document dumps. Never store plaintext passwords, tokens, raw AI prompts, request bodies or full PDFs. Restrict audit reads to authorized scope; teacher history view is not unrestricted audit access. Retention and any export audit requirement remain open; do not apply TTL to official audit/academic records without approved policy. When integrity requires it, append event in the same transaction as state change.

### 13.2 Authorization matrix (database view)

| Data | Super Admin | School Admin | Teacher |
| --- | --- | --- | --- |
| Schools / demo requests | Platform manage | Own school read | Own school permitted identity |
| Staff accounts | Provision school admins; platform aggregates | Manage teachers in own school | Own account only |
| Sessions/classes/subjects | No routine academic access | Own school manage | Assigned read |
| Student profiles/enrollments | Deny | Own school manage | Assigned read |
| Attendance | Deny | Own school manage | Attendance responsibility only |
| Marks | Deny | Own school manage | Assigned subject writes; scoped reads |
| Report cards | Deny | Own school approve/issue | Authorized class preview/download |
| Insights | Deny | Own school review | Assigned scope review |
| Audit | Platform events | Permitted school events | No broad audit access |

Class vs subject permissions and official approval are proposed defaults from FEATURES.md; do not elevate staff to unrestricted access. Validate actor, target school, account status, class/subject assignment and state before write/read. Do not allow `$where`, arbitrary client operators, aggregation stages, or client-selected field projections. Use allowlisted filters/updates and safe pagination limits. Protect against cross-school ID guessing, including nested references, bulk writes, exports, populates, count queries and background jobs. Reject queries without expected tenant scope; platform operations must use distinct service methods. A public endpoint cannot invoke school-owned read services. Never put `MONGODB_URI`, passwordHash, token digests or AI keys in browser responses.

### 13.3 Record lifecycle and privacy

Deactivate schools/accounts and archive reference data rather than deleting historical dependencies. Use explicit retention/erasure workflows only after requirements, permissions and applicable privacy obligations are agreed. For linked academic records, check dependencies and block unsafe deletes; no cascade delete on school suspension. Do not use database TTL for enrollment, marks, attendance, report snapshots or student identity. Store the minimum required information; no real student records in dev/test/demo, logs, public screenshots or external free-tier prompts. Separate roles for backup operations and protect encrypted backup files. Exact retention, restore objectives and real-school legal/privacy review are open; this document makes no compliance claim.

## 14. Query patterns, indexes and consistency

| Screen/workflow | Main access path |
| --- | --- |
| School directory | `schools` status, paginated; platform only |
| Teacher list | `users` schoolId + role + status |
| My Classes | `teacherAssignments` schoolId + teacherId + sessionId + active status |
| Class roster | `enrollments` schoolId + classId + effective date interval; scoped student lookup |
| Student details | `students` by schoolId + _id; authorized enrollments, records and marks |
| Daily attendance | Unique register key; attendance rows by schoolId + registerId |
| Student attendance history | schoolId + sessionId + studentId + dateKey range |
| Marks entry | schoolId + examId + classId + subjectId |
| Exam result | schoolId + examId + studentId; compare with configuration |
| Report history | schoolId + studentId + sessionId; current status and version |
| Insights | schoolId + sessionId + target scope; restrict assignment |
| Dashboard | scoped counts and date/exam aggregations; no global student scan |

These are proposed index shapes, not a command list. Review actual query plans (`explain`), keep only necessary indexes, avoid redundant prefixes, and measure data/index storage against M0 quota. For stable paging, use deterministic sort plus `_id` tie-breaker and add matching index if required. Avoid unbounded regex, unbounded aggregation sorts and N+1 lookups. Never allow full-collection scans through an unscoped user API.

Use atomic single-document updates where possible; use short MongoDB transactions for multi-document operations (school provisioning when atomicity is required, enrollment transfer, attendance submit/correction, exam finalization/reopening and report issue). Use same session for all transactional reads/writes and audit event where required. Check version/state condition on authoritative document inside transactions to prevent write-skew races; handle transient retry safely and duplicate keys explicitly. Keep external AI/email/PDF rendering outside transactions; no retry should duplicate external side effects. Test on actual replica-set-compatible MongoDB, not only mocks. Use bounded batch sizes and consistent failure reporting; do not rely on unlimited free-tier throughput.

## 15. Configuration, environments and migrations

- Backend reads `MONGODB_URI` from validated environment configuration; `.env.example` contains placeholder only. Do not paste actual Atlas connection string or secrets into this spec, Git, Codex prompt or frontend. Connect once with controlled pooling, not per request. Fail startup safely when connection/config is invalid; never log URI credentials.
- Create restricted database user for the application database, not Atlas organization owner credentials. TLS and restricted network access list are required; configure allowed host egress addresses in DEPLOYMENT.md. Do not assume open `0.0.0.0/0` is acceptable. Development, testing and hosted demo are isolated with distinct credentials and verified database names; a shared free cluster may host isolated demo/dev databases only if access and quota requirements are satisfied. Tests use local/isolated disposable replica set by default.
- Explicitly manage indexes in versioned migration/setup steps. Disable unreviewed production index synchronization/drops. Before adding unique indexes, check duplicates and resolve through approved migration; never silently delete records. Track migration version and rollback/forward-fix plan. Do not hard-reset real data. An optional migration ledger collection is infrastructure, not a product feature.
- Maintain a free-tier budget: monitor database plus indexes, bound page sizes/AI evidence and avoid PDFs/images/raw logs in MongoDB. Manual backups with MongoDB Database Tools where supported, encrypted storage, restricted access and restore test; details and schedule belong to DEPLOYMENT.md. No paid add-on automatically.

## 16. Synthetic seeds and acceptance criteria

Seed only obviously fictional fixtures: `Demo School A`, `Demo School B`, synthetic platform admin, one School Admin and teachers per school, class 10 A and subject Mathematics/Science, `Demo Student 01` / `DEMO-STU-001`, separate historical enrollment, attendance drafts/submitted register, open exam and scores including 0. Use `.invalid` example email domains (or a controlled test mail sink), generated test passwords and no fixed production credentials. A demo seed must be explicit, repeatable and environment-guarded. Two-school fixtures may reuse admission IDs to prove tenant-aware uniqueness.

Required test cases before claiming database modules complete:

- [ ] Common email login resolves only three allowed roles; duplicate canonical email rejected; Student has no account.
- [ ] Same admission ID in different schools accepted; same school duplicate rejected concurrently.
- [ ] Cross-school references and direct reads/writes/search/populate/aggregation/export denied, including mixed-tenant bulk input.
- [ ] Teacher cannot access unrelated classes or edit unrelated subjects; class teacher report access follows confirmed policy.
- [ ] Suspended school/disabled teacher cannot use existing session; historical records remain intact.
- [ ] Enrollment transfer atomic; overlapping dates rejected; historical roster preserved; roll uniqueness behaves as configured.
- [ ] Duplicate daily attendance rejected under concurrency; missing not absent; correction audited; submit/edit race rejected.
- [ ] Mark 0 valid; missing distinct; invalid, negative and excessive scores rejected; concurrent duplicate entry rejected.
- [ ] Student-detail and class grid read/write the same mark; finalized exam cannot be edited by stale request.
- [ ] Exact sums/percentages reconcile with configured max marks; incomplete results cannot become official.
- [ ] Report issue is versioned; previous snapshot immutable; amended/reopened results invalidate current report as required; unauthorized PDF access denied.
- [ ] AI draft records contain only necessary evidence and approved provenance; stale or rejected remarks cannot be issued; failure does not block PDF.
- [ ] Reset token expiry, single-use and revocation enforced before TTL deletion if implemented.
- [ ] Transactions rollback on injected failure; retries are idempotent; indexes are created and validated; backup restoration tested before real use.
- [ ] No secrets or sensitive raw records in seed fixtures, logs, external prompts or browser payloads.

## 17. Open decisions and future extension

| Decision to confirm | Impact |
| --- | --- |
| School code format, institution fields, number of school admins | School provisioning |
| Shared login identity and multi-school employment | Global email uniqueness and account model |
| Login transport, refresh/revocation, activation and recovery | Token storage and lifecycle |
| Academic calendar/timezone, active-session overlap, transfer/promotion policy | Rosters and historical eligibility |
| Teacher responsibility, multiple class teachers, assignment timing | Access and report rights |
| Attendance statuses, eligible days, locks/corrections and thresholds | Attendance validation and analytics |
| Examination eligibility, grade bands, passing, weights, precision/rounding, absence, retakes | Marks and final results |
| Report approval, scope of invalidation, signatures, exact-file retention | Issued snapshot and corrections |
| AI provider, rule versions, minimum sample, privacy/retention and budget | Insights and review |
| Demo request options, workflow, retention | Inquiry lifecycle |
| Retention, archive, lawful deletion, backup schedule, hosting network | Operations and production readiness |

Future student portal: add an explicit authenticated student identity/membership mapping to the existing `students._id` after role/access model approval. Do not copy marks/attendance or add student credentials now. Preserve student IDs and school ownership to enable this later. Parent accounts, payments, messaging, timetable and predictive ML remain deferred; no speculative collections.

## 17.1 B10.1 policy and immutable-report additions

`marks` now carries `absence:Boolean` (default false). When true, validation requires stored score `0`; it is a submitted academic result, not a missing mark. Marks are limited to two decimal places by the API/model validation. `reportCards` adds immutable `policyVersion`; its immutable `snapshot` contains the full applied policy provenance and calculated grade/pass values. The existing tenant/exam/student/version unique key and partial current-`ISSUED` key support append-only supersession: the previous document changes only lifecycle/link fields to `SUPERSEDED`, while its snapshot is never changed.

`academicInsights` keeps existing de-identified numeric indicators and version/fingerprint provenance. The active policy can be loaded from server configuration, but no policy, raw provider response, API key, student name, admission identifier or tenant identifier is stored in a provider payload. Calendar configuration remains absent: only submitted/locked attendance registers whose expected enrollment includes the student may support recorded-eligible-day absence evidence; unknown/unmarked days break a sequence.

## 18. Instructions to Codex

1. Read the latest FEATURES.md and this design before writing models. Treat the three-role scope as authoritative. Atlas M0 is the planned hosted option, not already connected; keep local test configuration independent.
2. Review existing repository, then implement in dependency order: schools/users → sessions/classes/subjects → assignments/students/enrollments → attendance → exams/marks → reports → analytics/insights. Demo requests are independent. Add indexes and test tenant isolation per module, not at the end.
3. Use explicit model definitions and central authorization/query services. Do not duplicate identity or academic scores in unrelated documents. Keep API routes and UI aligned with existing design specification.
4. Mark proposed schemas/policies as proposed in planning; do not silently decide open academic/security rules. Implement unaffected work first. Use free/open-source libraries and do not provision paid resources or real accounts without owner approval.
5. Do not generate production data, commit credentials, run destructive migrations, or enable a student-facing portal. Validate with synthetic multi-tenant data and report actual tests run, decisions, and blockers.

## 19. Official reference documentation

Service limits checked 2026-12-04; verify again at provisioning. The design is based on Classwise's existing local specifications and MongoDB's documented features, not on a live cluster.

- MongoDB Atlas pricing: https://www.mongodb.com/pricing
- Atlas Free cluster setup: https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/
- Atlas Free cluster limits: https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/
- Atlas backup options: https://www.mongodb.com/docs/atlas/backup-restore-cluster/
- Atlas Free cluster backup limitations/pricing: https://www.mongodb.com/docs/atlas/backup/cloud-backup/free-cluster-backup/
- MongoDB unique indexes: https://www.mongodb.com/docs/manual/core/index-unique/
- MongoDB partial indexes: https://www.mongodb.com/docs/manual/core/index-partial/
- MongoDB TTL indexes: https://www.mongodb.com/docs/manual/core/index-ttl/
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/
- Mongoose documentation: https://mongoosejs.com/docs/

