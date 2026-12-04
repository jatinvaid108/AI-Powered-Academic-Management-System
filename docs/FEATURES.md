# Classwise — Functional Requirements & Features

> **Project:** AI-Powered Academic Management System for Small Educational Institutions  
> **Product:** Classwise — multi-school academic management SaaS  
> **Scope:** MVP, responsive web application  
> **Audience:** Developers and AI coding agents (Codex, Claude Code, etc.)  
> **Revision:** 2026-12-04  
> **Status:** Product scope confirmed; detailed workflow defaults proposed; unresolved rules explicitly identified.

## 1. Purpose and scope decisions

This document specifies what Classwise must do, who may perform each operation, how the core workflows behave, and how to verify them. It is a functional requirements document, not application code, a database schema, an API contract or a deployment plan.

### 1.1 Latest scope clarification — important

**Only three authenticated roles are in the MVP: Super Admin, School Admin and Teacher.** The student-facing module (student account, login, dashboard and self-service access to attendance, results and report cards) is deferred to a later release.

This does **not** remove student records. School administrators must still be able to register and maintain basic student records, and authorized teachers must be able to view their students, inspect subject-wise marks, enter authorized marks and generate report cards. Attendance and examinations cannot operate without these records.

| In MVP | Deferred |
| --- | --- |
| Student directory and basic profiles for school staff | Student login and student accounts |
| Teacher access to assigned students' records | Student-facing dashboard |
| Attendance, marks, results and report cards maintained by staff | Student self-service attendance, results and PDF downloads |
| Teacher review of academic insights and remarks | Student-facing notifications and AI features |

**Interpretation:** The user's instruction to postpone Student Management is treated as postponing the independent student-facing portal, while preserving the minimal staff-side student-record management required by the stated workflows. Do not build a large student-information system (SIS), admissions portal or student account lifecycle in the MVP.

### 1.2 Relationship to other documents

- [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md): product purpose and high-level architecture. Its earlier four-role MVP and student self-service success criteria are superseded by this document.
- [TECH_STACK.md](TECH_STACK.md): technical foundation and supporting technology choices. Its references to four active roles are superseded for MVP scope.
- [FRONTEND_DESIGN_SPEC.md](FRONTEND_DESIGN_SPEC.md): verified visual direction and Figma design handoff. A designed or generated screen does not automatically authorize a feature.
- `DATABASE_DESIGN.md` (planned): collections, relationships, uniqueness constraints, indexes and data lifecycle.
- `DEPLOYMENT.md` (planned): hosting, environment configuration, backups and costs.

Resolve contradictions in favor of the latest explicit user instruction; flag any remaining conflict instead of silently implementing both versions. Other files are not modified by this document.

### 1.3 Requirement labels

- **Required:** Explicitly agreed MVP feature or necessary safety/functional constraint.
- **Proposed default:** A sensible minimal workflow or permission rule specified here for review; not an independently confirmed user decision. Use as a working baseline only if consistent with the implementation task and record it; seek approval for consequential policy changes.
- **Open:** Not finalized. Do not invent or hard-code these policies. Block only the affected operation if a decision is necessary; continue independent work.
- **Deferred:** Do not implement as part of the MVP.

## 2. Feature inventory

| ID | Module | MVP responsibility | Primary role |
| --- | --- | --- | --- |
| F01 | Public website and demo requests | Explain product; collect school demo inquiries | Visitor, Super Admin |
| F02 | Authentication and authorization | Secure staff login, account lifecycle and scoped access | All active roles |
| F03 | Multi-school management | Register schools, manage school administrators and account status | Super Admin |
| F04 | School dashboard | Summarize school academic operations and priorities | School Admin |
| F05 | Teacher management | Maintain teacher records and assign classes/subjects | School Admin |
| F06 | Basic academic structure | Sessions, classes, sections, subjects and assignments | School Admin |
| F07 | Staff-side student records | Minimal enrollment and student academic profiles | School Admin, Teacher |
| F08 | Teacher workspace | Assigned classes, students, subject marks and work requiring attention | Teacher |
| F09 | Digital attendance | Daily class attendance, review and correction | School Admin, Teacher |
| F10 | Examination management | Create exams and configure classes, subjects and maximum marks | School Admin |
| F11 | Marks and results | Record, validate, calculate and finalize examination results | School Admin, Teacher |
| F12 | Automated report cards | Preview, generate and download student PDFs | School Admin, Teacher |
| F13 | Academic analytics | Attendance and performance summaries | School Admin, Teacher |
| F14 | AI insights and personalized remarks | Flag patterns, draft explanations and remarks for human review | School Admin, Teacher |
| F15 | Security and privacy | Protect access, tenant boundaries and educational records | All modules |

The list is a product scope, not a mandate to build every feature at once. The student portal is not included.

## 3. Roles, permissions and access boundaries

### 3.1 Super Admin — platform owner

Required: register and manage institutions; create/manage their school administrator access; view platform-level usage and school status. The Super Admin is not a regular school staff member and should not routinely inspect individual student records, marks, attendance, report cards or AI prompts.

### 3.2 School Admin — principal or administration

Required: manage the academic records of their own school; create/manage teachers; configure academic structure; register students; manage attendance, examinations, results, report cards and school-wide insights. Cannot manage other schools or grant Super Admin privileges.

### 3.3 Teacher — academic staff

Required: work with authorized classes and subjects; see assigned student records; mark attendance; enter/update permitted marks; view student subject marks and academic history within the allowed scope; generate report cards when authorized; review and edit AI-assisted remarks. No access to another school or unassigned class merely by changing URLs or filters.

**Proposed assignment model:** distinguish a class-teacher responsibility (class roster, attendance, class-wide academic review and full report-card generation) from a subject-teacher responsibility (own assigned class/subject marks and subject-level review). These are permissions within the Teacher role, not additional login roles. A teacher can have both assignments. This allows the user's desired student-level report card workflow without granting every teacher unrestricted access to every subject or student.

### 3.4 Permission matrix

Legend: **Manage** = authorized create/read/update operations; **Read** = scoped read-only; **Assigned** = permitted only through class/subject responsibility; **—** = denied. The matrix expresses the proposed least-privilege workflow where fine-grained decisions have not yet been confirmed.

| Operation | Super Admin | School Admin | Teacher |
| --- | --- | --- | --- |
| Manage school registration and status | Manage | Read own school | — |
| Provision/disable school admins | Manage | — | — |
| Manage teacher accounts and assignments | — | Manage | Read own assignment |
| Configure sessions, classes, sections, subjects | — | Manage | Assigned read |
| Register/edit basic student records and enrollment | — | Manage | Assigned read |
| View individual student profile | — | Read own school | Assigned read |
| Record/correct daily attendance | — | Manage | Assigned attendance responsibility |
| Create/configure examinations | — | Manage | Assigned read |
| Enter/edit subject marks | — | Manage | Assigned subject only |
| View subject-wise marks across subjects | — | Read own school | Class responsibility; otherwise own subjects |
| Review complete class results | — | Manage | Assigned class responsibility |
| Finalize or reopen official results | — | Manage | Submit/review only (default) |
| Generate student report-card preview/PDF | — | Manage | Assigned class responsibility |
| Approve official report card for issue | — | Manage | Draft/submit (default) |
| View academic analytics | Platform aggregates only | Own school | Assigned scope |
| Generate and review AI insights/remarks | — | Own school | Assigned scope |
| Review demo inquiries | Manage (proposed) | — | — |

All staff may update their own permitted account information only through an authorized workflow. Role assignment, school association and academic permissions are checked server-side. Do not grant a teacher school-wide rights simply because a page is accessible from Teacher Management.

## 4. F01 — Public website and Request Demo

**Required:** Landing page, request-demo form and successful-submission confirmation. Visitors can view the landing page and navigate to login or demo request without an account. Use the existing Figma frames and frontend specification.

Request form: Full name, Work email, School or institution, Your role (required); School size and What would you like to explore? (optional, based on the verified design). Validate required fields and email format on the server, trim and limit text, reject malformed input and apply abuse protection. Do not collect student records here.

**Proposed default:** store valid demo inquiries and give Super Admin a simple internal list with contact details and a minimal follow-up status (new/contacted/closed). The contact/booking workflow is not a self-service school registration or calendar reservation. Confirmation appears only after successful submission. Preserve form values on recoverable errors and prevent accidental duplicate submissions. Email notifications are optional and subject to a configured free service; do not pretend an email was delivered.

**Open:** select options, retention policy, contact address, FAQ answers, pricing details, legal copy, and exact inquiry status policy. Do not publish unverified testimonials, school endorsements, pricing claims or unsupported functionality from marketing mockups.

## 5. F02–F03 — Authentication and multi-school administration

### Authentication

- Common login for the three active roles; redirect to the correct workspace from verified server-side role information. No public student signup or student login flow.
- Validate credentials, account status and school status. Provide a generic failure message rather than disclosing whether a particular account exists.
- Support logout, protected routes, expired-session handling and secure password recovery/activation where configured. Use established JWT/bcrypt direction; exact token lifecycle belongs to technical/security decisions.
- No hard-coded default production credentials. Initial Super Admin must be provisioned through a controlled process. Never expose credentials or send plaintext passwords in email/logs.
- Account recovery must not reveal whether an address exists; any reset mechanism must be time-limited, single-use and secure. Delivery mechanism and onboarding details remain open; do not mark recovery as complete until verified.

### Super Admin workflow

1. Open platform overview; see school counts, account status and aggregate usage based on available data.
2. Register a school with basic institution identity and operational contact information.
3. Provision its School Admin and associate the account with the correct school.
4. Review or edit school information and activate/suspend access when needed.
5. Retain existing school records when access is suspended; school data remains isolated.

**Proposed default:** schools have Active/Suspended states; suspended schools cannot access protected school workflows, including through previously issued sessions. Show confirmation for suspension and record the actor/time. Platform metrics are limited to institution and account aggregates. No subscription billing, revenue or payment processing, even if a generated mockup contains them.

**Open:** institution identifier format, uniqueness rules, exact school fields, admin invitation/activation delivery, number of administrators allowed and retention/deletion policy. Do not implement permanent destructive tenant deletion by default.

## 6. F04–F07 — School administration and basic records

### F04 — School Admin Dashboard

Provide the established School Admin Overview Figma layout, with school/session identity, student and teacher counts, today's attendance, upcoming exams, attendance trend, academic insights, recent activity and navigation. Use real authorized aggregates, not static mockup numbers, when connected to data. Show missing/no-data separately from genuine zero. Date, session, reporting period and metric definitions must be clear. Quick actions may lead to permitted core workflows; do not invent additional menu items.

### F05 — Teacher Management

School Admin can list/search/filter teachers; add and edit basic staff information; provision or deactivate teacher access; assign teachers to classes/sections/subjects and review assignments. Keep profile fields minimal: name, work/contact email, status and teaching assignments; other fields require a demonstrated need. Prevent duplicate or conflicting assignments according to approved academic rules. Deactivating a teacher must block access without deleting marks or attendance already recorded.

Teacher Management is the school-admin module for managing teachers. Teachers themselves use their own workspace and assigned classes/students views. Do not allow teachers to create staff accounts or edit their own assignment permissions.

### F06 — Academic structure

Manage the minimum reference data needed for academic records: academic session/year, class/grade, section, subject and teacher assignments. An enrollment identifies a student's class/section in a session. Examination subjects must belong to the applicable academic context. Keep historical session data readable after a new session is created. Do not erase prior marks when a student changes class or a teacher's assignment changes.

**Proposed default:** prevent removal of academic records referenced by existing attendance/results; prefer archive/deactivate where appropriate. Class and subject naming, uniqueness, promotion policy and session rollover rules are open. No automated timetable, syllabus, homework or course management.

**Confirmed MVP decision:** each school can have one active academic session at a time. Planned future and closed historical sessions may coexist; the active-session transition is enforced by the tenant-scoped database index.

### F07 — Staff-side student records (minimal MVP)

School Admin can register students, list/search/filter by class, admission identifier and status, edit basic profile information, assign enrollment and deactivate records while retaining history. Start with name, admission identifier, class/section, roll number if needed, enrollment status/date and academic session. Do not add sensitive demographic, medical, financial or family information without an approved need.

Teachers can access a student directory scoped to their assignments and open Student Details. The profile includes basic enrollment information, attendance summary/history, authorized subject-wise exam marks, academic progress, report-card status and relevant insights. No student credentials or student-owned accounts are necessary.

**Proposed default:** admission identifier unique within the school; roll number uniqueness within a class/section/session if used. Prevent duplicate enrollment; preserve historical records when status/class changes. Define transfer and correction behavior in the database/domain design. Staff-side student registration is necessary; student-facing management is deferred.

## 7. F08 — Teacher workspace and student-level workflow

This is a key MVP workflow requested by the project owner. The Teacher Dashboard should focus on assigned classes, attendance tasks, examination marks entry and relevant insights, not platform-wide administration.

| Area | Required behavior |
| --- | --- |
| My Classes | List only assigned classes/sections and relevant subjects. |
| Students | Open a class roster and search within the authorized list. |
| Student Details | View a student's enrollment, attendance, subject marks, result summary and report-card history within permission scope. |
| Marks Entry | Choose exam and authorized subject; add/update marks individually or from the class entry table. |
| Report Card | Preview and generate a student's report card when the teacher has full report-card authorization for that class. |
| AI Insights & Remarks | View academic indicators; request and review a suggested remark; edit or discard the draft. |

### End-to-end example (fictional)

1. A teacher signs in and opens My Classes → Class 10 A.
2. The teacher selects `Demo Student 01` (`DEMO-STU-001`).
3. The student details view shows attendance history and examination/subject marks that the teacher is permitted to see.
4. The teacher opens Term 1 → Mathematics and records 82 out of 100. The server validates the exam, subject, student enrollment, edit permission and mark range.
5. The saved mark appears in the student's results view. Overall results are recalculated using configured rules once all required inputs are available.
6. An authorized class teacher opens Report Card, reviews marks across all required subjects and an optional AI remark, and generates a PDF preview/download. A subject-only teacher may not bypass the class-level authorization to see unrelated subject records or generate a complete report.
7. Official finalization/issue follows the school's approved publication workflow. Under the proposed default the School Admin approves official issue, while the assigned class teacher can generate a draft PDF.

**Acceptance:** no student account is involved; the teacher can complete the authorized workflow from their dashboard. Student Details and Marks Entry use the same stored academic data and do not maintain duplicate per-teacher result records.

## 8. F09 — Digital attendance

**Required:** daily class-wise attendance marking, viewing, corrections and summaries.

1. Select academic session, class/section and school date; load the roster valid for that date.
2. Mark each eligible student Present or Absent. Unmarked represents missing input, not absence. Additional statuses such as Late/Excused are open decisions; do not treat the marketing preview as a confirmed status policy.
3. Save and review the register; show counts and completion state. Proposed default: allow draft partial entry, then submit once all eligible records are marked.
4. School Admin and authorized attendance-responsible teachers can review records and correct mistakes under the approved edit policy. Record actor/time for corrections.
5. Display student/class summaries for an explicitly selected date range/session. Prevent duplicate entries for a student on the same school date in the applicable register context.

**Proposed calculation:** attendance rate = present marked eligible days / total marked eligible days × 100 under the simple Present/Absent policy. Do not count Unmarked as Absent or divide by zero; show N/A for no marked days and separately show missing records. Use an approved school calendar and enrollment dates; do not assume every calendar day is a school day.

**Open:** school timezone/calendar, attendance eligibility, holidays, late/excused status treatment, submission locking and correction authorization, reporting thresholds. Marking for future dates and closed sessions must follow the approved policy; conservative default is to disallow future dates and locked-session edits.

**Acceptance:** a register can be saved/reopened; duplicate entries are rejected; class totals reconcile; a correction updates the student's summary; unauthorized users cannot modify the register or export it.

## 9. F10–F11 — Examinations, marks and results

### Examination setup

School Admin creates an exam with name, session, applicable class/section(s), subjects and per-subject maximum marks; schedule/date if applicable. Teachers view relevant exams and their permitted subject entries. Do not implement full timetable generation. Validate that configured subjects/classes belong to the school/session. Maximum marks must be positive. Do not silently modify maximum marks after scores exist: require an explicit controlled correction/revalidation.

### Marks entry

Provide both a class/subject marks-entry table and a student-level path to the same data. Show student identifier/name, subject, maximum marks, stored mark, completion/status and validation feedback. Allow only authorized edits. A blank/missing mark is distinct from zero. Validate numeric score within 0 and configured maximum; reject NaN, negative and out-of-range values. Decimal precision and exam-absence status are open policies. Do not replace missing or absent marks with zero unless an approved rule explicitly requires it.

**Proposed default workflow:** exam Draft → Open for entry → Staff review → Finalized; teacher submits/revises within permission and open-entry state; School Admin verifies and finalizes. Reopen only through an authorized action with a reason and review of affected reports. Show progress by class/subject and distinguish incomplete records. Bulk entry validates each row and provides clear failure feedback; do not report a complete save if only some rows were persisted.

### Deterministic results

Backend calculates official totals, percentages and grades. Under a proposed simple unweighted-by-subject-points policy, percentage = sum of earned marks / sum of applicable maximum marks × 100. Example: Mathematics 82/100 and Science 40/50 yield 122/150 = 81.33% before any approved display-rounding policy. Do not average percentages indiscriminately or use an LLM for calculations. Do not finalize an incomplete result. If no valid denominator exists, show N/A rather than inventing a result.

**Open:** grade boundaries, passing criteria, weighting, rounding precision, absence/exemption policy, rank calculation (not required), result finalization rights if different from default, exam amendment/versioning rules. No grade or pass/fail policy should be hard-coded without approval. The system can implement raw mark validation and arithmetic independently of final grading policy.

**Acceptance:** two edit paths update the same marks; 0 is stored correctly; invalid marks are rejected; differing maximum marks calculate correctly under approved rules; pending data is visible; finalized records cannot be changed silently; cross-tenant and unauthorized-subject edits fail.

## 10. F12 — Automated report cards

Required: generate a printable/downloadable PDF using PDFKit from stored academic records. School Admin and appropriately authorized teachers can select a student, session and exam/term, view a report preview, review any remarks and generate a PDF. Teacher access is not dependent on a student portal.

The report contains school identity, basic student identity/admission ID, class/section/session, examination name, subject-wise marks and maximum marks, totals, percentage, grades where configured, attendance summary for the specified period, and optional human-approved academic remarks. Layout follows the Classwise report-card design reference, with clear typography and pagination. Avoid unrelated sensitive data. Signatures/logo are included only if approved and supplied.

**Proposed default:** distinguish draft preview/PDF (clearly marked as draft; may show incomplete status) from official approved report. Official generation requires complete validated results and review of included remarks. School Admin approves official issue; authorized class teacher may preview/generate drafts and download finalized reports within their class. No automatic publication to student accounts in this release. Printing or staff-controlled distribution is the available MVP path; email or parent sharing is not assumed.

If a finalized result is corrected, do not silently change an already-issued document: invalidate or supersede the affected official report through a controlled workflow. The precise version/storage model belongs to the database design. Authorize both generation and downloads; no public predictable PDF links. PDFKit is free/open-source; do not introduce a paid PDF service.

**Acceptance:** PDF opens and prints; marks/totals match the authoritative result; long names/subjects fit; missing marks are handled clearly; draft and official outputs are distinct; unauthorized download fails; core PDF generation works even if AI is unavailable.

## 11. F13 — Academic analytics

School Admin sees school-wide authorized statistics and filters by academic session, date range, class/section, exam and subject where relevant. Teachers see only their authorized academic scope. Include:

- Attendance trends, present/absent counts, completion and students needing attendance review.
- Examination performance, subject/class averages, distribution and changes across comparable assessments.
- Individual student academic history in Student Details.
- Basic summary metrics in role dashboards with a clear reporting period.

Aggregate only eligible data from the correct school and session. Do not present incomplete records as poor academic performance. Compare percentages rather than raw marks when maximum marks differ, and use consistent cohort/assessment context. Explain missing or incomparable data and avoid false precision. No real-time predictive engine, automated student ranking or cross-school student comparisons required.

**Acceptance:** analytics reconcile with attendance and results, filters change the correct dataset, no-data and zero are distinct, and teacher queries cannot expose unauthorized data through aggregation or search.

## 12. F14 — AI academic insights and personalized remarks

### Required two-stage workflow

1. Retrieve authorized records within the selected school and teacher/class scope.
2. Calculate attendance percentage, consecutive recorded absences, subject scores and comparable performance changes deterministically in the backend.
3. Apply configurable rule-based checks to identify observations worth reviewing. Only supported observations proceed to the next stage.
4. Send the minimum necessary de-identified indicators to an external LLM, or a local model if selected. Use no student names, admission IDs, school identifiers, credentials or raw records in external prompts. Development and free-tier AI demonstrations use only synthetic data. Aggregate indicators may still be sensitive; de-identification alone does not establish privacy compliance.
5. Validate the returned text and associate it with the originating evidence; show it as a draft, not an established fact or prediction. Never permit model output to alter academic records or execute operations.
6. Authorized teachers or administrators review, edit, approve or discard draft remarks. Only an explicitly approved remark may be included in an official report card.

### AI-assisted feature examples

| Feature | Example (synthetic) |
| --- | --- |
| Attendance concern | 7 of 10 eligible recorded days present; request review of recent attendance. |
| Performance trend | Comparable Mathematics scores declined from 84% to 72%; suggest reviewing recent assessments. |
| Personalized remark | “Shows progress in English; additional practice in Mathematics may be helpful.” Use only when supported by the selected indicators. |
| AI overview | Plain-language explanation of calculated classroom attendance/performance statistics. |

**Proposed defaults:** AI generation is an explicit staff action or triggered by a defined review workflow, not an expensive request on every page load. Use bounded input/output, rate limits and validation; avoid repeated requests for unchanged data where practical. Display the evidence period and a clear AI-assisted/draft indicator. If the provider fails, the UI still shows calculated statistics and allows manual remarks and ordinary report generation. Do not fabricate an AI response. Never infer causes, diagnoses, personality, intelligence or sensitive traits from attendance/marks. Do not decide promotion, punishment or official grades using AI.

**Open:** provider/model, attendance thresholds, minimum sample size, comparison window, prompt/output format, approval and refresh rules, caching policy and budget. These must be configured and tested before enabling the related feature. Prefer a free-tier or local model for the synthetic-data demonstration; do not send real student data to a free-tier service without approved privacy arrangements. Keep the provider replaceable and credentials server-side.

**Acceptance:** known synthetic indicators produce traceable observations; no unsupported claims or personally identifying input; draft is visibly distinct from approved text; rejected drafts do not appear on official PDFs; provider timeout/quota exhaustion does not prevent core workflows; unauthorized AI requests fail before provider invocation.

## 13. F15 — Security, privacy and cross-cutting behavior

These constraints apply to every module, including search, filtering, exports, dashboard aggregates, direct identifiers, PDF generation and AI requests.

- **Tenant isolation:** derive school scope from verified identity and authorization, not a client-provided school ID. All tenant-owned records and queries must be constrained to the correct school. Do not allow cross-school associations. Super Admin has a distinct platform scope rather than automatic academic record access.
- **Role and assignment checks:** backend denies unauthorized actions even when the frontend hides them. For teachers, verify both class and subject/attendance/report authorization. Never accept role elevation or assignment edits from unauthorized clients.
- **Account status:** disabled/suspended users or schools must lose protected access under the approved session lifecycle. Preserve academic history and prevent unauthorized data destruction.
- **Data protection:** hash passwords using bcrypt, protect credentials/secrets, validate server inputs, use HTTPS in hosted environments, restrict output fields and avoid private records in logs or public pages. Never commit secrets or real educational records.
- **Integrity:** validate linked academic records and enrollment eligibility; prevent duplicate attendance and mark records; preserve actor/time for meaningful corrections and finalizations; avoid silent changes to official results. Handle concurrent changes with an appropriate consistency policy.
- **Error handling:** clear validation feedback, generic sensitive auth errors, no internal stack traces. Distinguish loading, empty, no permission, missing data, partial data and failed requests. Confirm consequential actions and prevent duplicate submissions.
- **Accessibility:** keyboard navigation, labels and semantic controls, visible focus, readable contrast, non-colour-only status cues and responsive layouts. Follow the verified Classwise design system.
- **Synthetic fixtures:** use `Demo School A`, `Demo School B`, `Demo Teacher 01`, `Demo Student 01` and dummy identifiers such as `DEMO-STU-001`. No real student information in seeds, logs, AI prompts or screenshots.
- **Cost constraint:** prioritize free/open-source technologies and free-tier infrastructure. No paid APIs, premium libraries or mandatory subscriptions without explicit owner approval. Target a no-additional-service-fee college demonstration within quotas; actual hosting/AI capacity and privacy conditions must be verified in `DEPLOYMENT.md`. PDFKit remains the report-generation library.

## 14. UI reference map and navigation

Use the existing Figma file and `FRONTEND_DESIGN_SPEC.md` for verified styling. Screen references establish visual patterns, not additional functional scope. Generated images are supplementary design mockups, not editable Figma or proof of working code.

| Screen / flow | Reference | MVP status |
| --- | --- | --- |
| Landing | [Figma](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=9-2) | Required |
| Request Demo and confirmation | [Form](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=15-2), [Confirmation](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=15-56) | Required |
| Authentication | [Desktop](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=26-32), [Mobile](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=26-93) | Required; recovery derived from same design |
| School Admin Dashboard | [Figma](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=30-163) | Required |
| Student directory and detail (staff use) | [Directory](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=33-253), [Details](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=34-526) | Required, scoped to staff permissions |
| Attendance | [Figma](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=35-669) | Required |
| Teachers, classes and subjects | Derive from approved directory/detail patterns | Required; separate Figma not necessary |
| Examination, marks, report cards, analytics | Generated UI references + established app shell | Required |
| Teacher and Super Admin dashboards | Generated UI references + established design system | Required; ignore out-of-scope mockup controls |
| Student Dashboard | Existing generated reference | Deferred; do not implement |

Suggested navigation (not a finalized URL/API contract):

- Super Admin: Overview, Schools, school admin access, demo inquiries (proposed), Settings/Account.
- School Admin: Overview, Classes, Students, Teachers, Attendance, Examinations, Report Cards, Analytics & AI, Settings/Account.
- Teacher: Overview, My Classes, Assigned Students, Attendance, Marks Entry/Examinations, Report Cards (authorized), Insights & Remarks, Account.

The Teacher workflow must be able to enter a student record from a class roster; do not require a standalone student-facing portal. Use shared navigation, filter, table, card, form, detail and status components. Settings/help/search controls should not be represented as operational if their behavior is unimplemented; no invented routes or dead-end actions presented as working.

## 15. Open product decisions before affected implementation

| Decision | Why it matters |
| --- | --- |
| Teacher class vs subject permissions and cross-subject viewing | Ensures teachers can create complete reports without exposing unrelated academic data. |
| Account provisioning, activation and recovery | Determines access lifecycle and any email dependency. |
| Academic session/calendar/timezone, enrollment changes | Ensures daily registers and historical reporting are accurate. |
| Attendance statuses, eligibility, locking, correction and threshold | Determines attendance calculations and risk flags. |
| Exam states, mark precision, grade boundaries, passing, weights, missing/absence treatment | Defines official result calculation and review. |
| Official report approval, corrections, versions, signatures and distribution | Protects accuracy and avoids unauthorized release. |
| AI provider, thresholds, minimum samples and privacy requirements | Determines valid evidence, free-tier feasibility and safe outputs. |
| Demo request handling, contact workflow and retention | Defines how prospective schools are contacted. |
| Data retention, archiving and deletion | Protects school records and applicable privacy obligations. |
| Deployment and email availability | Determines operational readiness and real-world service limits. |

These are not reasons to stall unrelated development. Preserve the distinction between an unresolved policy and an agreed feature. Do not hard-code arbitrary grade bands, attendance cutoffs or privacy/legal claims.

## 16. Proposed implementation sequence

This is a suggested order to minimize dependencies, not an instruction to start coding now.

1. Establish repository structure, shared visual components and authentication/tenant boundary; use synthetic fixtures and tests.
2. Implement Super Admin school registration, school-admin provisioning and school status.
3. Implement School Admin academic sessions/classes/sections/subjects, teachers and assignments, basic student records.
4. Implement Teacher workspace, scoped student profile, attendance and summaries.
5. Implement examinations, subject marks, deterministic results and report cards.
6. Implement analytics, rule-based insights, human-reviewed AI remarks and graceful fallback.
7. Complete public website/demo flow, UI refinements, integration/security/accessibility testing and demonstration readiness. Public UI work may proceed independently earlier if useful.

For every phase, verify the backend permission model and end-to-end behavior before claiming completion. Do not implement the deferred student portal.

## 17. MVP acceptance checklist

- [ ] A visitor can submit a valid demo request, and success/error feedback matches actual outcomes.
- [ ] Three active roles can sign in and access only authorized workspaces. No student login/dashboard is created.
- [ ] Super Admin can register two fictional schools, provision their administrators and manage school access without routine student-record access.
- [ ] School A and School B cannot access each other's records through altered URLs, search, filters, direct IDs, bulk operations, reports or AI endpoints.
- [ ] School Admin can create basic academic structure, assign teachers and register students without creating student accounts.
- [ ] A Teacher can see an assigned class roster, open a student profile and view authorized attendance/subject marks.
- [ ] An authorized Teacher can enter a student's marks from both class entry and student detail, and both views reflect the same records.
- [ ] Unauthorized teachers cannot read/edit other classes or subjects, including within the same school; full report access requires the corresponding authorization.
- [ ] Daily attendance can be recorded, corrected and summarized with consistent counts and no duplicate records.
- [ ] Examination setup and score validation handle missing, zero, out-of-range and differently weighted maximum marks correctly under approved rules.
- [ ] Results and grades are calculated by tested backend logic; finalized results cannot be silently modified.
- [ ] Authorized Teacher and School Admin can generate appropriate student PDFs; draft/official state is clear, and official marks match the authoritative results.
- [ ] AI insights are traceable to evidence, privacy-preserving and require human review of remarks before official use.
- [ ] Core academic workflows and manual remarks continue when AI/email services fail or quotas are exhausted.
- [ ] The interface follows existing Classwise Figma guidelines and works with clear loading/error/empty states and accessible controls.
- [ ] Development/test/demo data is fully synthetic; no secrets or real student data enter public previews or external AI services.
- [ ] No unapproved paid dependency or student-facing module is introduced.

## 17.1 B10.1 approved demonstration academic policy

The approved versioned MVP policy uses one active session per school, Asia/Kolkata as the default school timezone, PRESENT/ABSENT attendance with unmarked data distinct, School-Admin-only reasoned/audited submitted-attendance corrections, two-decimal marks/display percentages, point-weighted overall percentage, a 33% pass requirement in every required subject, missing marks as incomplete, and explicit examination absence as a distinguishable zero. Custom weighting, exemptions and other exceptional treatments remain blocked. Grade bands are A+ (90+), A (80–<90), B+ (70–<80), B (60–<70), C (50–<60), D (33–<50), and F (<33). Policy provenance is retained in issued report snapshots.

Class teachers may create drafts; a School Admin alone issues official reports from finalized complete results. Duplicate issue is rejected. A reasoned amendment must be re-finalized before an official report can be superseded; the older snapshot is retained, linked and downloadable. AI observations are advisory and reviewable. Approved thresholds are attendance below 75%, a decline of at least 10 percentage points between comparable complete results and three consecutive recorded eligible absences. Missing attendance, holidays and unknown calendar dates are not absences; insufficient evidence is explicit. Gemini is limited to synthetic, server-allowlisted numeric indicators.

## 18. Explicitly deferred and out of scope

**Deferred student portal:** student accounts, student authentication, personal dashboard, self-service attendance, results, report-card download and student-facing notifications. These may be added in a future release through explicit approval. Preserve student academic records and relationships now so future self-service access can be added without duplicating data; do not build unused student authentication or permissions in advance.

Also excluded: dedicated parent portal, fee/payments/subscriptions, payroll/HR, transport, hostel, library, timetable automation, full LMS, homework/classroom messaging, native mobile apps, offline sync, predictive ML or AI tutoring. Responsive web remains in scope. No business or financial features solely because a generated dashboard shows them.

## 19. Instructions to Codex and other coding agents

1. Read `PROJECT_OVERVIEW.md`, `TECH_STACK.md`, `FRONTEND_DESIGN_SPEC.md` and this document. The latest three-role scope in this file overrides earlier references to four active roles.
2. Inspect the repository before proposing changes; do not assume an empty or finished application. Follow the task actually authorized by the owner.
3. Implement the approved workflow and authorization checks, not just a visually similar screen. Reuse existing components and the established MERN stack.
4. Keep student records and teacher workflows in scope; do not create student login or a student dashboard. Avoid unapproved feature expansion.
5. Treat proposed defaults as reviewable decisions, open policies as unresolved, and generated UI imagery as reference only. Do not invent official grades, permission policies, routes or provider credentials.
6. Do not introduce paid services without explicit approval. Keep external AI behind server-side controls and use synthetic fixtures for demonstration.
7. Document decisions, tests, failures, unresolved questions and remaining work. Never claim a feature works without verification.

**Summary:** Classwise MVP enables Super Admins, School Admins and Teachers to manage multiple isolated schools, basic academic records, attendance, examinations, results, report cards and human-reviewed AI insights. Teachers can work directly with authorized student records and generate report cards. The separate student-facing portal will be developed later.
