# Classwise — Project Overview

> **Official project title:** AI-Powered Academic Management System for Small Educational Institutions  
> **Product name:** Classwise  
> **Product type:** Multi-tenant, web-based academic management SaaS  
> **Scope:** Minimum Viable Product (MVP)  
> **Document purpose:** High-level project context and scope for developers and AI coding agents, including Codex and Claude Code.

---

## 1. Project Introduction

Classwise is an AI-powered academic management platform designed primarily for small and rural educational institutions. It provides a single digital workspace in which schools can manage students, teachers, classes, subjects, attendance, examinations, results and report cards.

The platform will support multiple schools while keeping each school's records isolated. Different user roles will receive appropriate access to academic information and administrative operations.

Alongside conventional academic management, Classwise will analyse attendance and examination records to identify patterns that may require attention. AI will help convert these findings into understandable observations and personalized academic remarks that teachers and authorized school staff can review.

Classwise is intended to be a lightweight, affordable alternative to complex school ERP systems, not a comprehensive ERP or an AI teaching platform.

## 2. Problem Statement

Small educational institutions often face the following challenges:

- Attendance, marks and other academic records are maintained manually or across disconnected spreadsheets.
- Repeated data entry and manual calculations increase administrative effort and the risk of errors.
- Preparing examination results and report cards consumes valuable staff time.
- Teachers and administrators have limited visibility into attendance patterns and changes in academic performance.
- Students who need academic support may not be identified early enough.
- Existing commercial school ERP systems may be too expensive, complicated or resource-intensive for smaller institutions.

## 3. Project Goals

The project aims to:

- Digitize essential academic and administrative workflows in one place.
- Reduce repetitive work through automated academic calculations and report-card generation.
- Provide clear, role-specific interfaces that are easy for platform administrators and school staff to use.
- Support multiple institutions through a shared application with secure school-wise data isolation.
- Help teachers and administrators identify attendance and performance concerns using academic analytics and AI-assisted insights.
- Keep the product focused, maintainable and practical for smaller institutions.

Affordability and ease of use are design goals; actual costs and effectiveness must be evaluated during implementation and testing.

## 4. Target Users and Roles

Classwise has three authenticated user roles in the MVP. Each role has a dedicated workspace and permissions appropriate to its responsibilities.

| Role | Primary responsibilities | Access boundary |
| --- | --- | --- |
| **Super Admin** | Manage school registration, school administrator accounts, school status and platform-level usage. | Platform administration; no routine access to individual student records. |
| **School Admin** | Manage the school's students, teachers, classes, subjects, academic sessions, attendance, examinations, results, report cards and analytics. | Own school only. |
| **Teacher** | View assigned classes, subjects and individual student records; record attendance, enter authorized subject marks, review academic performance and AI-assisted remarks, and generate report cards where permitted. | Own school and authorized class/subject assignments only. |

**Student records remain in the MVP, but the independent Student Portal is deferred.** Students do not have login accounts, personal dashboards or self-service access to attendance, results or report cards in this release. Authorized school staff manage their academic records.

The proposed administrative workflow is: Super Admin registers a school and creates its School Admin account; the School Admin creates academic sessions, classes, subjects, teacher accounts and student records, then assigns teachers to classes and subjects. Teachers work within those assignments. By default, teachers do not create classes or register students; any delegated registration permission requires owner approval. Class teachers may review complete results and generate report cards where authorized, while subject teachers may edit marks only for assigned subjects. Detailed approval and finalization rules remain governed by `FEATURES.md`.

The three authenticated roles share a common login entry point. The backend determines the appropriate role and, for school users, their school membership. Public signup is not part of the MVP; staff accounts are created through authorized administrative onboarding. Account activation and recovery workflows remain subject to the decisions documented in `FEATURES.md`. Selecting or manipulating a role on the frontend must never grant permissions.

Detailed permissions and account lifecycle rules belong in `FEATURES.md` and the relevant implementation specifications.

## 5. MVP Feature Overview

The following modules define the initial product scope. The detailed workflows, validations, edge cases and acceptance criteria are documented in `FEATURES.md`.

| Module | What it does |
| --- | --- |
| Public Website & Request Demo | Introduce Classwise, explain its benefits and allow interested institutions to submit a demo request. |
| Authentication & Role-Based Access | Provide secure staff sign-in and role-appropriate access; implement account activation and recovery according to approved policies. |
| Multi-School Management | Register and manage schools on a shared platform while keeping their data separate. |
| Basic Student Records (staff-side) | Allow School Admins to register students, maintain basic profiles and assign students to classes and sections. No student authentication or portal. |
| Teacher Management | Allow School Admins to maintain teacher records and accounts, and assign classes and subjects. |
| Teacher Workspace | Allow teachers to view assigned classes and individual student records, access authorized subject marks and academic history, and perform permitted attendance, marks, report-card and AI-review operations. |
| Class, Subject & Academic Session Management | Maintain the minimum academic structure required for attendance, examinations and reporting. |
| Digital Attendance | Record, update and review daily attendance for students and classes. |
| Examination Management | Create examinations, configure applicable classes, subjects and maximum marks. |
| Marks & Results Management | Record subject-wise marks, calculate totals, percentages and grades, and finalize results according to authorized staff workflows. |
| Automated Report Cards | Generate report cards from approved academic records; support authorized staff preview, approval, PDF downloads and printing; no student self-service portal. |
| Academic Analytics | Present attendance rates, examination performance, trends and summaries using charts and statistics. |
| AI Academic Insights | Highlight potential attendance and performance concerns based on calculated academic indicators. |
| AI Personalized Remarks | Draft contextual academic remarks for authorized staff to review before publication. |
| Security & Privacy | Protect authentication, enforce role permissions, isolate school data and safeguard student information. |

Keep staff-side student records, teacher and academic-structure management intentionally simple. Do not introduce unrelated HR, finance or enterprise modules into these features.

## 6. AI Integration — Intended Approach

AI is a decision-support feature, not the primary system of record. Academic calculations should be deterministic and performed by application logic rather than delegated to a language model.

The intended workflow is:

1. Retrieve attendance and assessment records within the authorized school and user scope.
2. Calculate relevant academic indicators such as attendance percentage, subject averages and changes in performance.
3. Use rule-based checks to identify patterns that may warrant review.
4. Send only the minimum necessary, non-identifying structured indicators to an approved external LLM API. Use fictional student data for development and demonstrations; do not send real student records to an unapproved AI service.
5. Generate plain-language observations and suggested academic remarks.
6. Allow authorized teachers or school administrators to review the output and make the final decision.

For example, if a learner's attendance falls below a configured threshold and recent marks show a downward trend, Classwise can flag those observations and suggest a teacher review the learner's progress.

**AI boundaries:**

- Do not use AI to calculate official grades, determine promotions or make final decisions about students.
- Do not publish AI-generated remarks without authorized human review.
- Do not send names, admission IDs, credentials or unnecessary personal information to an external AI service.
- The core attendance, examination and report-card workflows must remain usable if the AI service is unavailable.
- Do not claim that AI can reliably predict student outcomes; predictive modelling is outside the initial scope.

The model provider, prompts, thresholds, output validation and fallback behaviour will be finalized in later specifications.

## 7. High-Level System Architecture

Classwise will follow a client-server architecture, with separate frontend, backend and data responsibilities.

```mermaid
flowchart TD
    U[Super Admin / School Admin / Teacher] --> F[React Frontend]
    F <-->|REST APIs| B[Node.js + Express Backend]
    B <-->|Authorized data access| D[(MongoDB Atlas)]
    B <-->|Minimized academic indicators / draft insights| AI[External LLM API]
    B --> P[PDF Report Card Generation]
```

- **Frontend:** Public website, demo request flow, authentication, role-specific dashboards and academic interfaces.
- **Backend:** Authentication, authorization, tenant-scoped data access, validation, academic calculations, business logic, AI integration and report-card generation.
- **Database:** Persistent storage of school-specific academic and account information.
- **External AI service:** Generates suggested explanations and remarks from controlled academic indicators. It must not have direct database access.

The detailed database design and deployment topology are documented separately in `DATABASE_DESIGN.md` and `DEPLOYMENT.md`. API contracts must be defined and verified during the relevant implementation phases.

## 8. Technology Stack Summary

The agreed foundation is the **MERN stack**. This table records the current planned choices at a high level; `TECH_STACK.md` defines detailed tooling, recommended versions and open technical decisions.

| Area | Planned technology |
| --- | --- |
| Frontend | React.js, JavaScript, HTML and CSS |
| Backend | Node.js and Express.js |
| Database | MongoDB Atlas (M0 Free tier for development and demonstration) |
| Data modelling | Mongoose ODM |
| Communication | REST APIs |
| Authentication | JSON Web Tokens (JWT) |
| Password hashing | bcrypt |
| AI integration | External LLM API; provider not yet finalized |
| Report-card PDFs | PDFKit |
| Design | Figma and supplementary UI mockups |
| API testing | Postman |
| Version control | Git and GitHub |
| Development environment | VS Code and AI coding agents such as Codex |
| Frontend hosting | Netlify Free |
| Backend hosting | Render Free |

Follow the detailed selections and proposed defaults in `TECH_STACK.md` and `DEPLOYMENT.md`. The LLM provider and other explicitly open decisions remain unfinalized. Prioritize free and open-source technologies and free-tier services; do not enable paid services or upgrades without explicit owner approval. Free-tier hosting and database capacity are limited and are intended for the college MVP demonstration, not guaranteed production readiness.

## 9. UI/UX Direction

The existing Classwise design system is the visual foundation of the application. The interface should be calm, approachable, professional and consistent across public pages and authenticated workspaces.

- Reuse the established colour palette, typography, layout patterns, navigation, forms, cards and other shared components.
- Use `FRONTEND_DESIGN_SPEC.md` as the detailed source of truth for the Landing Page, Request Demo flow, Authentication and School Admin Dashboard.
- Use the existing Figma frames for staff-side Students Management, Student Details and Attendance Management. For required pages without approved Figma frames, extend the same design system, theme and reusable components. Supplementary generated references may be consulted only when consistent with the approved Figma designs and current MVP scope.
- Treat generated UI images as visual references, not proof of implemented functionality or finalized interactions.
- Build all required screens using the shared design system rather than creating inconsistent designs for each module; do not wait for a dedicated Figma design for every required page. Do not build the deferred Student Portal.
- Provide accessible, responsive web interfaces; distinguish verified Figma layouts from responsive adaptations that still require design decisions.

**Figma design file:** https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ

## 10. Security, Privacy and Quality Principles

Classwise handles educational records, including information about minors. Security and privacy are requirements, not optional enhancements.

- Enforce school membership, role permissions and record ownership on the backend for every protected operation, including reports and exports. Never rely only on frontend route protection.
- Prevent cross-school access, including requests that use another school's record identifiers. Do not accept a client-provided school ID as proof of authorization.
- Hash passwords securely; never store plaintext passwords or hard-code credentials, tokens or API keys.
- Validate input on the server and protect academic records against unauthorized edits, disclosure or publication.
- Keep private student records out of public marketing previews, AI prompts, logs and demonstration datasets. Use clearly fictional records for testing and screenshots.
- Maintain deterministic academic calculations and verify them with tests, including attendance and grading edge cases.
- Ensure the application remains understandable, maintainable and accessible, with clear loading, empty and error states.

Detailed security controls, token lifecycle, database constraints and test criteria must be specified before the relevant functionality is implemented. Do not claim regulatory compliance or production readiness without verification.

## 11. Out of Scope for the MVP

The following are intentionally excluded from the initial release:

- Independent Student Portal, student authentication, personal student dashboards and self-service access to attendance, results and report cards. Basic student records and authorized staff-side academic workflows remain in scope.
- Fee collection, payments and accounting.
- Payroll, HR and staff salary management.
- Transport, hostel and library management.
- Automated timetable generation.
- A dedicated parent portal or parent messaging platform.
- Native mobile applications and offline synchronization.
- Advanced predictive machine-learning models and automated student classification.
- A full learning management system (LMS), online classes or an AI tutoring chatbot.

These features may be considered later; they are not approved implementation requirements. A responsive web application is not the same as a dedicated mobile application.

## 12. Project Documentation and Source-of-Truth Rules

This file defines **what Classwise is, why it exists and its high-level boundaries**. It is not intended to contain every implementation detail.

All seven project specifications are located inside `ClassWise/docs/`. The repository-level `AGENTS.md` is located at `ClassWise/AGENTS.md`, not inside `docs/`.

| Document (relative to repository root) | Responsibility | Status |
| --- | --- | --- |
| `docs/PROJECT_OVERVIEW.md` | Product purpose, users, MVP scope and architectural direction | This document |
| `docs/FRONTEND_DESIGN_SPEC.md` | Verified Figma design specifications and UI handoff | Prepared |
| `docs/TECH_STACK.md` | Technology choices, dependencies, versions and tooling | Prepared; open choices identified |
| `docs/FEATURES.md` | Detailed feature requirements, workflows, permissions and acceptance criteria | Prepared |
| `docs/DATABASE_DESIGN.md` | Collections, relationships, constraints, indexes and tenant isolation | Prepared |
| `docs/DEPLOYMENT.md` | Environments, infrastructure, configuration, release and operational procedures | Prepared |
| `docs/IMPLEMENTATION_PLAN.md` | Phase-wise development tasks, page inventory, dependencies and verification | Prepared |
| `AGENTS.md` | Mandatory coding-agent instructions, security, design, cost and Git policies | Prepared; repository root |

Keep these documents consistent. Follow the latest owner-approved three-role MVP scope in `FEATURES.md` and the mandatory instructions in `AGENTS.md`. Resolve stale references to student authentication or the independent Student Portal in favor of the deferred scope. Follow the relevant domain specification for technical details; report other conflicts and unresolved decisions instead of silently inventing requirements. Verify that the files are present in the actual repository before implementation.

## 13. Instructions for AI Coding Agents

When working on Classwise:

1. Read root-level `AGENTS.md`, this overview and the relevant specifications in `docs/` before making changes.
2. Inspect the existing repository and read the relevant available specification files before implementation. Do not assume the repository is empty or fully implemented.
3. Follow the approved phase in `docs/IMPLEMENTATION_PLAN.md`; do not implement the entire project or proceed to the next phase without owner approval.
4. Keep implementation modular, reusable and consistent with the established architecture and UI design system.
5. Do not introduce new features, frameworks, services or major architectural decisions without justification and approval where necessary.
6. Treat tenant isolation, authentication, role permissions and student privacy as fundamental constraints.
7. Use synthetic data for examples, development seeds and tests. Do not use real student records.
8. Test changes and report what was completed, what was verified, what remains unresolved and any decisions requiring confirmation.
9. Never claim an integration, feature or deployment is working unless it has been verified.
10. Follow the mandatory environment-variable and `.gitignore` instructions in `AGENTS.md`. Keep credentials backend-only and never commit secrets.
11. Do not execute any Git command, including read-only commands, without explicit owner permission. All staging, commits, pushes, branch operations and pull requests are performed by the owner; do not bypass this restriction through scripts, GitHub CLI, APIs or other tools.

## 14. Current Project Status and Success Criteria

The product scope, planned MERN architecture and visual design direction have been established. Editable Figma designs and generated UI references exist. The frontend design handoff and all eight project documentation files (including root `AGENTS.md`) have been prepared. The owner has confirmed that the `ClassWise/` folder exists and Git has already been initialized. Do not initialize Git again.

This overview does not establish that application code, backend services, AI integrations or deployment are complete. The coding agent must inspect the actual repository to determine implementation status.

The MVP will be considered functionally successful when the Super Admin can register schools and onboard School Admins, authorized school staff can independently manage their academic structure and student records, teachers can access assigned classes and individual student data and record authorized attendance and subject marks, report cards can be generated accurately and downloaded by authorized staff, and staff can review AI-assisted observations without compromising privacy or tenant isolation. Student login and self-service access are not MVP success criteria. Detailed acceptance criteria are documented in `FEATURES.md` and `IMPLEMENTATION_PLAN.md`.

---

**Summary:** Classwise is a focused, multi-school academic management web application that combines essential school administration, automated academic reporting and human-reviewed AI insights for small educational institutions.
