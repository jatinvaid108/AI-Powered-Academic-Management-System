# Classwise — Frontend Design Specification

**Purpose:** implementation handoff for AI coding agents and frontend developers.  
**Source:** read-only inspection of the actual Classwise Figma file, including screenshots, visible layer trees, local variables, typography, dimensions, Auto Layout and component properties.  
**Revision:** 3 December 2026.  
**Scope:** Landing, Request Demo (including confirmation), Authentication (login), School Admin Dashboard (overview). This document is not application code and does not authorize redesign or new product features.

**F2 owner override (2026-12-05):** The approved F1 design is preserved, but oversized source buttons are intentionally reduced through shared sizes: navigation 42px, hero 50px, dashboard 38px, form submission 46px, small actions 34px. Public header/hero whitespace is reduced accordingly. Historical 100px measurements below describe the Figma source, not the current required implementation. F2 uses existing CSS branding/tokens and extends the dashboard shell for Super Admin without editing Figma. Unsupported marketing claims and inactive destinations are replaced with implemented product content/section links; legal/pricing pages are not invented. Missing mobile layouts are adapted using the same theme.

## 1. Source of truth and implementation rules

Use this document together with the following exact Figma frames. Values in this document are derived from the inspected frames, not the previously generated UI images or presentation mockups. In particular, do not substitute the bright-blue/purple dashboard images, graduation-cap logo, generic icon-heavy UI, or a different landing-page design.

| Reference | Frame | Dimensions | Status |
|---|---|---|---|
| [Landing desktop](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=9-2) | `9:2` | 1440 × 4983 | Desktop reference |
| [Request Demo desktop](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=15-2) | `15:2` | 1440 × 1354 | Desktop reference |
| [Request confirmation](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=15-56) | `15:56` | 1440 × 912 | Success-state reference |
| [Login desktop](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=26-32) | `26:32` | 1440 × 900 | Desktop reference |
| [Login mobile](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=26-93) | `26:93` | 390 × 844 | Mobile reference |
| [School Admin overview](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=30-163) | `30:163` | 1440 × 1040 | Desktop reference |
| [Landing mobile draft](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ?node-id=16-47) | `16:47` | 390 × 772 | Explicitly unfinished |

**Evidence convention:** “Verified” refers to observed Figma layers or screenshots. “Recommended / undefined” refers to implementation guidance that has not been designed or approved in Figma. Follow verified values at the corresponding viewport; do not silently replace them with suggested values. If a necessary product decision is unresolved, keep it configurable or flag it rather than inventing a feature. No prototype reactions were found on any of the inspected frames or their descendants; visual controls do not establish working functionality. All coordinates are CSS-pixel equivalents at 1×, and are rounded from inspected geometry. Child coordinates are relative to their immediate parent unless described as page coordinates. Heights of content-led sections are reference heights, not mandatory clipping boxes. Component widths may include a 1px border; use border-box sizing and compare visible alignment against the frame. No design changes were made during the audit.

## 2. Overall design language

Warm, restrained, editorial education SaaS. The public pages use generous vertical whitespace, warm ivory backgrounds, large confident headings, alternating copy and small product previews, simple solid buttons and plain typography. Authentication shares that brand but introduces a powder-blue product-story panel. The School Admin application is more compact, with a white navigation shell, warm canvas, subtle bordered white surfaces and sparse use of blue for active items. The visual emphasis comes from scale and layout rather than shadows, gradients, decorative art, or crowded iconography.

- Use left-aligned reading text even within centrally positioned heading blocks; this is how the source actually renders. Center the block, not necessarily each line of text.
- Preserve the distinction between blue public CTAs and dark-ink authentication/application primary actions.
- Use simple, mostly flat surfaces, restrained borders, solid fills, and rounded corners. No prominent drop shadows were evident in the reviewed screenshots. No new shadow, gradient or motion system is specified.
- Use real HTML text and components for marketing previews, forms and charts; do not embed screenshots as functional UI.
- Keep sample data synthetic. The source includes example school names and student-like names in the marketing cards; do not treat them as actual clients or student records. Use Demo Student 01 / DEMO-STU-001 style fixtures. Do not publish the trust-strip names as actual endorsements unless separately verified and approved.

## 3. Design tokens

### 3.1 Colours — verified local Figma variables

| Variable | Hex | Role |
|---|---|---|
| `color/primary` | `#3155A6` | Public primary CTA; active links and nav; chart highlight; logo; closing CTA background |
| `color/tint` | `#E5EDF9` | Light blue tint |
| `color/powder-blue` | `#E5EDF9` | Same value as tint; auth panel, selected nav, sample charts |
| `color/ink` | `#182320` | Main text, dark footer, auth/app primary button |
| `color/muted` | `#53605B` | Secondary text, placeholders, inactive nav |
| `color/canvas` | `#FAF9F6` | Warm off-white background |
| `color/white` | `#FFFFFF` | Cards, fields, white sections, inverse text |
| `color/border` | `#E2E5E0` | Subtle outlines and dividers |
| `color/success` | `#3F7B50` | Semantic success token |
| `color/danger` | `#A94935` | Semantic error token |
| `color/sage` | `#E6EFE6` | AI band, success-like light surfaces, avatar background |
| `color/sand` | `#F7ECD9` | Warm eyebrow pill, callout, exam date tile |
| `color/peach` | `#F4E5DD` | Secondary warm accent |

One mode was returned in local variables; no dark mode is specified. Keep tint and powder-blue semantic aliases, not divergent colours. Use CSS custom properties or the project's existing token mechanism. Do not replace these with default framework blue/gray values. Standard visible borders are thin, approximately 1px. Confirm exact border placement by screenshot comparison.

### 3.2 Typography — named Figma styles

Plus Jakarta Sans for large headings and numeric display; Inter for UI, body, small labels, buttons and most card titles. Use real font files from an authorized source with the necessary weights; do not approximate with Arial. Suggested fallback: system sans-serif. No font files are bundled in this handoff.

| Named style | Family / weight | Size / line height (px) |
|---|---|---|
| Website/Display | Plus Jakarta Sans 700 | 64 / 72 |
| Website/Heading 1 | Plus Jakarta Sans 700 | 48 / 56 |
| Website/Heading 2 | Plus Jakarta Sans 700 | 38 / 46 |
| Website/Heading 3 | Plus Jakarta Sans 600 | 24 / 32 |
| Website/Body | Inter 400 | 16 / 26 |
| Website/Small | Inter 400 | 14 / 21 |
| Website/Body Medium | Inter 600 | 16 / 24 |
| Website/Button | Inter 600 | 15 / 20 |

All these named styles have zero letter spacing. **Actual layers override named style sizes and line heights:** use the following observed values where specified. Figma AUTO line-height means use the font's natural line metrics; exact browser parity depends on font files. Do not assume the named Display 64px style is used by the actual hero.

| Actual use | Font / weight | Size / observed line height |
|---|---|---|
| Landing hero | Jakarta 700 | 60 / 81 |
| Landing hero body | Inter 400 | 19 / 26 |
| Landing section title | Jakarta 700 | 42 / 57 |
| Landing feature heading | Jakarta 700 | 34 / 46 |
| Landing AI heading | Jakarta 700 | 40 / 54 |
| Landing closing title | Jakarta 700 | 44 / 59 |
| Landing section body | Inter 400 | 17 / 23 |
| Marketing benefit title | Jakarta 600 | 22 / 29 |
| Marketing step title | Jakarta 600 | 24 / 32 |
| Marketing preview title | Inter 600 | 18 / 24 or 21 / 28 |
| Marketing eyebrow | Inter 600 | 13 / 18–19 |
| Request Demo hero | Jakarta 700 | 48 / 70 |
| Request Demo form title | Jakarta 700 | 28 / 41 |
| Request Demo intro subheading | Jakarta 700 | 24 / 35 |
| Request confirmation heading | Jakarta 700 | 40 / 58 |
| Login title (both viewports) | Jakarta 700 | 40 / AUTO (50px observed box) |
| Login panel headline | Jakarta 700 | 46 / AUTO (58px per line observed) |
| Login metrics | Jakarta 700 | 28 / AUTO |
| Dashboard title | Jakarta 700 | 32 / AUTO (40px observed) |
| Dashboard KPI number | Jakarta 700 | 36 / AUTO (45px observed) |
| Dashboard card title | Inter 600 | 18 / AUTO |
| Dashboard general UI | Inter 400/600 | 11–14 / AUTO |
| Shared brand wordmark | Inter 600 | 21 / 28–30 |

### 3.3 Spacing and radii

Verified local spacing variables: 4, 8, 12, 16, 24, 32, 48, 64, 96px. Verified radius variables: 6, 8, 12, 16px. Actual page layouts also use explicit values such as 10, 14, 18, 20, 22, 28, 36, 68, 72, 80, 88, 104 and 120px; these are intentional source geometry, not a reason to round everything to the nearest token. Actual shapes also use radius 24 (auth panel), 18 (36px circular avatar), 4 (chart bars). Use full roundness for circular monograms. Preserve public 100px-high button instances rather than automatically shrinking to 48–52px; they are unusually tall but verified in source screenshots and layer dimensions.

## 4. Shared layout and component system

### 4.1 Public website shell

- Desktop reference width 1440; horizontal gutters 120px, inner content 1200px centered. Use a fluid container with max-width 1200 and responsive gutters instead of hard-coding viewport coordinates for every element.
- Public header: 140px total at 1440, padding 20px vertical and 120px horizontal; horizontally spaced brand, navigation and right actions; center vertically. Landing links have 28px gap. Landing right actions have 12px gap. Request/confirmation use the same visual header but one Back to home action; their nav is represented as one text layer in Figma, which should be implemented as individual accessible links.
- Public footer: full-width ink surface, 36px vertical and 120px horizontal padding, 126px (landing) /129px (request/confirmation). Left brand 20px Inter 600, tagline 14px Inter 400, gap 8px. Right links 14px white: Privacy, Security, Contact, © 2026 Classwise. Footer links are visually represented as one text layer; separate semantic links for actual frontend.
- Auth shell intentionally does not use the full marketing navigation or public footer. Admin shell intentionally does not use marketing navigation.

### 4.2 Reusable component specifications

| Component / Figma master | Verified appearance and sizing | Reuse / inputs |
|---|---|---|
| BrandMark | 28px solid primary circle, 10px gap, 104px wordmark Inter 600 21px; combined 142 × 28–30 | Public, login, admin. No cap/book icon |
| Public primary button `6:9` | primary fill, white Inter 600 15/20, radius 12, padding 12/24, fixed height 100, width fits label | Label; destination/action supplied by parent |
| Public secondary button `6:11` | white fill, border, ink text Inter 600 15/20, radius 12, padding 12/24, height 100 | Label; destination/action |
| Eyebrow pill | radius 16, 8px vertical/12 horizontal, Inter 600 13/18–19, ink; sage or sand or powder-blue | Text and semantic tone; no gradient |
| Marketing benefit `6:13` | white/border, 360px desktop width, radius 16, 24px padding, gap 16; title Jakarta 600 22/29, body Inter 15/23 | Title and body; actual reference 118px high but allow text wrap |
| Marketing preview | white/border, radius 16, padding 24, gap 16; card widths 500–520 | Shared shell; different content slots |
| FAQ row `6:16` | 720 × 100, white/border, radius 12, padding 16/24, spaced question and blue plus; question Inter 600 16/24, plus 22/24 | Question; expanded answer state not designed |
| Demo field | 500px ref width, label Inter 600 14/20, 8px gap; 52px input, radius 12, border, white, padding 14/16, placeholder Inter 400 15/22 | Label, required flag, placeholder, type, value, validation |
| Auth field `26:25` | 420 × 77 desktop; 342 × 77 mobile; label 14px/600, gap 8; input 52px, radius 8, white/border, horizontal padding 16 | Label, Placeholder, Show visibility boolean (only password shows Show) |
| Auth submit `26:30` | 420 × 52 desktop, 342 × 52 mobile; ink fill, radius 8, white Inter 600 15px centered | Label, action |
| App button `30:25` | 144 × 40 for Quick action; ink fill, radius 8, white Inter 600 14px | Label/action; width by context |
| App navigation item `30:27` | Default / Active variants, 216 × 40, radius 8, 12px left/right padding, 7px dot then 12px gap, 14px Inter 600 | Label, active state; powder-blue/primary vs transparent/muted |
| App statistic `30:103` | 264 × 132, white/border, r12, 16px padding, 8px gap; label 14/600 muted, value Jakarta 36/700 ink, detail 12/400 muted | Label, value, detail |
| App insight item `30:107` | 396 × 66 ref, canvas/border, r8, padding 12, gap 8; 8px primary dot; title 14/600, detail 12/400 | Title, description; grow for long text |
| App activity row `30:112` | 612 × 48; 32px powder-blue tile r8 + 8px primary dot, 12px gap; title 13/600, context/time 12/400 | Title, context, timestamp |
| App exam row `30:120` | 396 × 52; sand 48 × 48 date tile r8, gap 12; day Jakarta 18/700, month Inter 10/600; subject 14/600, detail 12/400 | Day, month, subject, class/time |
| App attendance chart `30:127` | 660 × 300; white/border r12; 24px padding; 12px gap; plot 612 × 190 | Date range, daily values, optional highlight; accessible data alternative |

The public primary, secondary, benefit and FAQ masters were resolved via their actual instances. Auth fields and submit and application components are directly present in the file. Do not introduce a new component library style in place of these. Preserve differences in radius, size and CTA colour by component variant. Component names above are conceptual frontend names, not a requirement to use a particular programming language or framework.

## 5. Landing Page — desktop and mobile draft

### 5.1 Desktop composition (1440 × 4983)

The root is a vertical layout without inter-section gaps. Each section paints its own background. The following y positions are reference coordinates from the root.

| Section / node | Y / H | Background | Layout |
|---|---:|---|---|
| Navigation `9:3` | 0 / 140 | canvas | Shared public header |
| Hero `9:17` | 140 / 739 | canvas | Two columns, padding 80 top /104 bottom /120 sides |
| Trust strip `9:42` | 879 / 135 | white | Thin border; 36px vertical padding |
| Core workflows `9:49` | 1014 / 998 | canvas | Heading + alternating rows; 88px vertical/120 horizontal, 48px gap |
| Benefits `9:82` | 2012 / 507 | white | Heading + 3 cards; 88/120 padding, 48 gap |
| AI insights `9:98` | 2519 / 518 | sage | Two columns, 88/120 padding |
| How it works `9:116` | 3037 / 536 | canvas | Heading + 3 steps; 88/120 padding, 48 gap |
| FAQs `9:138` | 3573 / 802 | white | Heading + four rows; 88/120 padding, 48 gap |
| Closing CTA `9:157` | 4375 / 482 | primary | 88px top/bottom, 20 gap, centered blocks |
| Footer `9:162` | 4857 / 126 | ink | Shared public footer |

### 5.2 Header and hero

Header brand x120, links near x496, right group x1072. Labels: Platform, Solutions, Resources, Pricing; Log in (94×100), Book a demo (142×100). Do not invent dropdowns or sticky behavior: neither is shown. Hero left column x120 width 540, y80 relative to section, vertical gap 20. Right preview x800 width 520, y179 relative. Left copy:

- Sand eyebrow: BUILT FOR BETTER SCHOOL DAYS (240×34).
- H1: “Less admin. More time for every learner.” 60/81, wraps to three lines at 540px.
- Paragraph (510px): “Classwise brings attendance, exams, communication and insights into one calm, connected workspace for schools.” 19/26 muted.
- Two CTAs with gap 12: “See Classwise in action” (219×100, primary), “Explore features” (169×100, secondary).
- Assurance text: “✓ No credit card  ·  ✓ Set up with your team” (15/20, muted, 600). Confirm business claims before production.

Right preview: 520×357, radius 16, padding 24, border, white. “Today at a glance” 18/24, then two 220×127 metric cards separated by 12px (sage 92% attendance today; powder-blue 18 tasks in motion). Metric figures 32/43 Jakarta bold, supporting labels 13/18 Inter muted. Below, “Grade 9 · Section A” and three synthetic student/status text rows with 16px spacing, two Present and one Late. This is a noninteractive illustrative card, not a dashboard embed. Retain layout, use explicitly fictional names.

### 5.3 Trust strip

Full-width white bordered section, centered stack, gap 20. First line “Built with educators, for the rhythm of real school life” (14/19, Inter 600, muted). Four name wordmarks (16/22, Inter 600), gap 64. Source names: Northstar Academy, Greenfield School, Oakridge International, Springdale Public. These are not verified clients. Keep only in controlled design fixtures or use approved placeholder text until actual endorsements are available. No image logos are present.

### 5.4 Core workflows

Centered 720px heading block, gap 14; eyebrow centered, title/body blocks left-aligned. Sage pill “ONE CONNECTED PLATFORM”; heading “Everything your school needs to stay in sync”; muted 650px subcopy “Purpose-built flows for the work that happens every day—not a generic dashboard.”

- First row (section-relative y358, width 1200, height 268): left 430px copy, right 500×268 preview at x700 relative to row. Heading “Attendance that takes a minute, not a meeting.”; body 410px “Give teachers an intuitive daily flow and families timely, clear updates.”; three bullets: Live classroom status / Family-ready notifications / Simple trends for leaders. Copy gap 16, bullets 16/22. Preview “Attendance, without the paper chase”, powder-blue pill “9A · 31 learners”, four synthetic student rows (three Present, one Late).
- Second row (section-relative y674, height 236): left 500×233 preview; right 430px copy at x770. Preview title “Report cards that tell the story”; example student label and sage “Overall · A-” pill on same row; English 88, Maths 92, Science 84 with dark horizontal block bars. Copy heading “Exams and report cards, with context.”; body “Bring assessment data together so every report is clear, useful and ready to share.”; bullets Flexible grading / Progress at a glance / Thoughtful family communication. Use actual measured font styles; source bars are text block glyphs, equivalent simple graphical bars are acceptable for legibility without changing appearance.

### 5.5 Benefits

Centered 720px heading block; sage pill “A CALMER WAY TO RUN SCHOOL”; H2 “More clarity for every role”; description “Classwise helps teams spend less energy coordinating and more energy supporting learners.”

Three 360px cards at x160 /540 /920, gap 20, section-relative y301. Source height 118. Titles and descriptions:

| Title | Body |
|---|---|
| For teachers | Keep attendance, notes and parent communication in one easy flow. |
| For leaders | See what needs attention and make decisions with confidence. |
| For families | Receive meaningful updates without chasing information. |

The source body text extends beyond some card bounds. **Do not reproduce clipping:** use normal wrap inside available card width and allow equal-height cards to grow. This is a necessary rendering safeguard, not a redesign. Family communication appears in marketing copy but does not establish a parent portal or messaging implementation.

### 5.6 AI insights

Sage section. Left x120 width 475, gap 18; right x810 width 510, preview 240px high. Sand eyebrow “THOUGHTFUL AI, HUMAN DECISIONS”; 40/54 heading “Spot the patterns worth a closer look.”; 450px body “Classwise turns everyday signals into plain-language prompts—so your team can act sooner, with context.”; secondary CTA “See how insights work” (213×100).

Preview: white card, sage “AI INSIGHT” pill, Jakarta 600 25/34 “Attendance is improving in Grade 9.”, 15/20 muted copy “A small rise in late arrivals is concentrated on Mondays. Consider adjusting morning support.”; small powder-blue “View pattern” and sand “Share with coordinator” pills, gap 8. These are preview labels, not verified actionable controls. Do not make live AI calls from public landing.

### 5.7 How it works

Same section heading pattern. Sage “HOW IT WORKS” pill; “A smoother start, step by step”; “Bring your team along with practical support at every stage.” Row of 310×170 cards, gap 32, total width 994 centered. Each has a blue-tint number pill, title Jakarta 600 24/32, body Inter 16/22, padding 24/gap 16.

1. 01 — Map your day — We learn how your school works today.
2. 02 — Set up simply — We configure the essentials with your team.
3. 03 — Grow with confidence — Use clear signals to refine your routines.

Allow body wrapping, especially steps 2 and 3, which exceed their text bounds in source.

### 5.8 FAQs and closing CTA

FAQ heading block: “FAQS”, “Questions, answered clearly”, “A few common things school teams ask before getting started.” Four 720×100 bordered rows, vertical gap 12, plus icon right:

1. Can Classwise fit our current school process?
2. How do you support staff onboarding?
3. Can families access the information they need?
4. What kind of insights can we expect?

All shown collapsed. Answers, expanded state, animation and multiple-open policy are undefined. Implement semantic accordion infrastructure only when approved answer content is supplied; do not fabricate policies or features. Closing band: primary blue, white 44/59 headline in 720px block “Make school operations feel more human.”, white 18/24 body in 620px block “See how Classwise can create more breathing room for your entire community.”, white secondary button 227×100 “Book your tailored demo”. Footer follows directly.

### 5.9 Mobile landing (verified unfinished frame)

390×772, canvas, horizontal padding 24, top 24, bottom 32, gap 24. Simple Classwise / Menu text header at y24; blue eyebrow 12/17 at y70; H1 38/53 width342 y111; body 16/22 width342 y294; primary CTA y384 (219×100); secondary CTA y508 (169×100); powder-blue placeholder card x24 y632, 342×108, r16, padding24, gap12: “Product preview” / “Mobile composition in progress”. No completed mobile hero preview or below-fold sections. Do not ship the placeholder as a finished production feature. Mobile menu open state and all other mobile sections are undefined. See section 9 for explicitly recommended responsive adaptations.

## 6. Request Demo and confirmation

### 6.1 Desktop form page (1440 × 1354)

Shared public header at y0–140, with Back to home (149×100) and central nav. Main section y140–1225 (1085 high), padding top72, bottom96, sides120. Canvas background. Left introduction x120, right form x772, both y212 global. Two-column layout uses space-between, left width470, right width548. Form card extends to y1129. Footer starts y1225.

Left column: vertical gap22. Sage eyebrow “LET’S TALK ABOUT YOUR SCHOOL” (244×35). H1 “See a calmer school day in action.” (48/70, width470, two lines). Body “Tell us a little about your school and we’ll tailor the conversation to your team’s priorities.” (18/26, width440). H2 “What happens next” (24/35). Numbered text (16/23, width440) with three separated steps:

- 01 We’ll get in touch to understand your needs.
- 02 We’ll arrange a conversation at a suitable time.
- 03 We’ll show you the workflows that matter to you.

Sand callout 440×115, r16, padding20, gap8, title Inter 600 16/23 “A conversation, shaped around you”; body 15/22 “Bring your questions. We’ll explore whether Classwise is a good fit for your school.”

Right form `15:21`: white/border, radius16, 548×917 reference, padding 28 vertical/24 horizontal, gap20. Title “Request your demo” 28/41 Jakarta bold, helper “Fields marked * are required.” 14/20 Inter muted. All 6 fields are 500px wide and 80px high at reference (label 20px, gap8, field52). Within card, field group y positions 130,230,330,430,530,630. Field order and text:

| Label | Placeholder | Required (visible *) | Expected semantic control |
|---|---|---|---|
| Full name * | Your name | Yes | Text input |
| Work email * | you@school.edu | Yes | Email input |
| School or institution * | Your school’s name | Yes | Text input |
| Your role * | Select your role ▾ | Yes | Select; options unspecified |
| School size | Select an approximate range ▾ | No | Select; ranges unspecified |
| What would you like to explore? | Tell us about your priorities | No | Single-line text as drawn; no textarea height shown |

Submit “Request a demo”, primary button 165×100, left aligned (card-relative x25 y730). Privacy notice (width480, 13/19 muted, y850): “By submitting, you agree to be contacted about your request. Please review our privacy policy.” No checkbox or additional fields are shown. Form field arrows appear next to placeholder text, not at far right; preserve their compact visual position if using custom selects, while providing semantic keyboard support. Dropdown contents, validation, disabled/submitting/failure states, actual endpoint, privacy URL and consent policy are undefined.

### 6.2 Confirmation page (1440 × 912)

Frame `15:56`. Same header 140, footer y783–912. Main section height643 with 120px vertical padding, centered card x380, y260 global, width680, height403. Card white/border, r16, padding48, gap20. Center the card and eyebrow/CTA; title/body text blocks remain left-aligned as verified. Sage “REQUEST RECEIVED” pill 153×35. H1 “Thanks for reaching out.” (40/58, width580), body width560 18/26: “Your demo request is with us. Our team will be in touch to learn more about your school and arrange the next step.” Secondary “Back to home” 149×100 centered. No success illustration or checkmark. Confirmation is only shown after successful request acceptance; do not pretend submission succeeded on failed request. No response timeframe shown.

## 7. Authentication (Login)

### 7.1 Desktop (1440 × 900)

Root canvas with 24px padding. Left region x24 y24, 652×852, transparent. Right panel x676 y24, 740×852, powder-blue, radius24. No marketing nav. Left logo global x72 y52. Form x140 y234 global, 420×436. Align form centrally horizontally within left region; no outer card, no border around the form itself. At reference, form y210 relative to left region. Left bottom links x72 y831 global (13px muted): “Privacy policy  ·  Help & support”.

Form layout: vertical gap24. Intro 420×77, heading “Welcome back.” (40px Jakarta 700, 50px box), gap8, subtitle “Sign in to your Classwise workspace.” (Inter 16, 19px box). Email and password each use Auth / Field, 420×77, label 14/600, gap8, input52, r8, border, 16px horizontal padding. Form-relative group y positions: intro0, email101, password202, recovery303, submit344, support420. Email placeholder `name@school.com`; password `Enter your password`; Show text on right inside password input only, Inter 13/600 primary. Recovery “Forgot password?” right aligned, Inter 14/600 primary. Submit “Sign in” full width, 52px high, dark ink, r8, white centered 15/600. Final support copy “Need access? Contact your school administrator.” Inter 13/400 muted. No signup, social auth, remember-me, role selector, organization selector, or extra password icon.

Right panel: inner stack centered both axes, nominal padding68 vertical/80 horizontal, gap24; actual first child starts y34 within panel because content exceeds nominal padded area. Use actual appearance and allow natural height/overflow safeguards on smaller displays. Element geometry relative to panel:

| Child | x,y | W×H | Details |
|---|---|---|---|
| Eyebrow | 270,34 | 200×15 | BUILT FOR BETTER SCHOOL DAYS, 12/600 blue |
| Headline | 95,73 | 550×174 | “Less admin.\nMore time for every learner.” Jakarta 46/700, three lines |
| Body | 110,271 | 520×42 | “A calmer, connected workspace for attendance, exams and academic progress.” 17px muted |
| Metrics | 144,337 | 452×91 | Two 218×91 white cards, gap16, r12, border, padding16 vertical/20 horizontal, labels 13, values28 Jakarta bold: Students enrolled 248; Today’s attendance 94% |
| Attendance snapshot | 122,452 | 496×251 | White/border, r16, padding20, gap16 |
| Academic insight | 122,727 | 496×92 | Sage/r12, padding16/20; title15/600 and copy14 muted |

Chart header “Attendance this week” 16/600 and “94%” 24 Jakarta bold blue. Illustrative bars: 8 bars 28px wide, heights 56,82,65,104,91,118,97,132; gaps18; radius4; first seven powder-blue, last primary. Bottom labels Mon Tue Wed Thu Fri, Inter12 muted. Source has eight bars and five labels, so this is decorative rather than a valid quantitative chart; keep as visual sample or obtain corrected data mapping before making interactive. Insight copy “Review attendance trends to spot learners who may need support.”

### 7.2 Mobile (390 × 844) — verified

Single column, canvas background, no story panel. Logo x24 y30 (142×28), form x24 y166, width342, height436. Exact same field order, fonts, vertical gaps and submit height as desktop; input and submit fill available width. Footer links x24 y795. Preserve this at 390×844. On shorter screens, allow vertical scroll and keep footer after content instead of overlapping form or on-screen keyboard. No tablet or intermediate breakpoint provided.

### 7.3 Authentication behaviour

Source contains no prototype actions. Expected behaviour inferred from controls and previously established product scope, not verified Figma interaction: email/password input, masked by default, Show/Hide accessible toggle that preserves value, Enter submits, route to authenticated workspace according to server-authorized role. No public signup or client-side role selector. Forgot password links to recovery flow; recovery/reset/activation screens have not been separately designed as part of this scope. Reuse the auth shell and fields if those routes are later implemented. Do not reveal account existence, log credentials, or simulate successful authentication. API contract, error messages, loading states, lockout policy, password requirements, session and redirect URLs are undefined here. Use the actual application's authentication service when available.

## 8. School Admin Dashboard (Overview)

This is the fourth requested page (clarified by the owner). It is not a public school demo or the demo confirmation page. It is the reference for internal School Admin application UI.

### 8.1 Desktop shell (1440 × 1040)

Root horizontal layout with no gap. White sidebar x0 w248 h1040, 1px border; main workspace x248 w1192, canvas. Sidebar 24px vertical /16 horizontal padding; top/bottom groups space-between. Top bar white/bordered, w1192 h72, horizontal padding32, space-between centered. Content begins y72, padding32, gap24, usable width1128. Main layout should support scrolling for longer data; fixed Figma canvas is only the reference viewport/content snapshot.

### 8.2 Sidebar and top bar

Sidebar master `30:34`: inner width216. Logo x17 y25 global (shared circle mark). Identity card x17 y77, 216×62, white/border, r12, padding12, gap8. Monogram 36×36 powder-blue r8, “GV” blue Inter14/600; name “Green Valley School” 13/600 and “School workspace” 11 muted, gap4. Demo school name is illustrative, not a real customer claim. Sidebar groups separated by 24px. Group label uppercase 11/600 muted, rows gap4. Nav row 216×40, radius8, padding12, dot7, gap12. Active Overview powder-blue fill and primary dot/text; others muted on white. No decorative line icons in source.

- WORKSPACE: Overview, Classes, Students, Teachers.
- ACADEMICS: Attendance, Examinations, Report Cards, Analytics & AI.
- PREFERENCES: Settings, Help & support.

Bottom account group x17 y962, width216, height53. Divider 1px then gap16. Sage circular AD 36px, title School Admin 13/600, Administrator 11 muted, gap4. No dropdown chevron or logout state shown.

Topbar master `30:89`: left breadcrumb “Workspace / Overview” (13px, muted/ink, last bold), gap12. Right group gap12: search 220×38 with white/border/r8, placeholder “Search workspace” (13px), small canvas shortcut pill “⌘ K” 12/600 (39×23, r6, 4/8 padding); session 74×38 “2026–27” (13/600, white/border/r8); circular AD 36×36 sage. Source does not show notification bell or global icons, session dropdown chevron, or search icon. Avoid adding them solely because generated image mockups include them. Keyboard shortcut/search behaviour, session selection and avatar menu are undefined.

### 8.3 Main content reference geometry

All following coordinates are global relative to the 1440×1040 dashboard unless indicated. Main title row x280 y104, 1128×65. Heading “School overview” Jakarta 32/700, subtitle “Here's what's happening at your school today.” Inter14 muted, gap8. Right aligned date pill “Wed, 2 Dec 2026” 134×40, r8, white/border, Inter13/600 muted, followed by + Quick action 144×40 (ink/r8), gap12.

| Area | x | y | Width | Height |
|---|---:|---:|---:|---:|
| Title row | 280 | 104 | 1128 | 65 |
| KPI row | 280 | 193 | 1128 | 132 |
| Attendance chart | 280 | 349 | 660 | 300 |
| Academic insights | 964 | 349 | 444 | 300 |
| Recent activity | 280 | 673 | 660 | 280 |
| Upcoming exams | 964 | 673 | 444 | 280 |
| Illustrative data note | 280 | 977 | 293 | 15 |

Four KPI cards, equal width264 with 24px gaps (x280,568,856,1144). Each white, border, r12, padding16, gap8, label14/600 muted, number36 Jakarta bold, supporting12/400 muted. Fixture values:

| Label | Value | Detail |
|---|---:|---|
| Total students | 248 | Across 12 active classes |
| Total teachers | 18 | Active teaching staff |
| Attendance today | 94% | 233 of 248 students present |
| Upcoming exams | 4 | Scheduled in December |

Do not use these counts as production data or add growth percentages, billing cards, grades/rank, etc. Use school-scoped real values only after integration. Dates are fixed design fixtures, not current time.

### 8.4 Attendance overview chart

White card r12 border, padding24, 12px vertical gap. Header “Attendance overview” 18/600; subtitle “23–27 Nov 2026 · School-wide attendance” 12 muted; right canvas pill “Last week” 12/600 r6, padding4/8. Plot x25 y78 within card, 612×190. Five horizontal gridlines start x47, width563, at y20,56,92,128,164; labels 100%,75%,50%,25%,0% (11px muted). Bar baseline y164; width58, gap50, radius6; first bar x77; values and dates:

| Day label | Value | Approx bar height | Fill |
|---|---:|---:|---|
| Mon 23 | 92% | 132 | powder-blue |
| Tue 24 | 96% | 138 | powder-blue |
| Wed 25 | 89% | 128 | powder-blue |
| Thu 26 | 95% | 137 | powder-blue |
| Fri 27 | 94% | 135 | primary |

Value labels above bars 11/600 (last primary), day labels below baseline 11 muted; legend at bottom “Daily attendance rate” (12 muted) preceded by 8px blue dot. Render proportional bars with accessible labels/table alternative. Chart range menu/tooltip not specified. Source legend is close to bottom boundary: give it room on wrap, no clipping.

### 8.5 Academic insights

White bordered card 444×300, r12, padding24/gap12. Header “Academic insights” 18/600; right powder-blue badge “AI-assisted” (83×23, r6, 12/600 primary). Subtitle “Review signals before taking action.” 12 muted. Two 396×66 canvas/bordered insight items, gap12, r8, padding12, title14/600, description12 muted, 8px primary dot before title:

- “8 students need attendance review” / “Attendance below the school's threshold.”
- “3 students with declining results” / “Recent assessment scores show a downward trend.”

Bottom blue link “Review all insights →” 13/600. This card is decision support; do not present AI alerts as diagnoses or definitive judgments. No public AI chat or AI generation controls on this dashboard. Use school-approved thresholds and teacher review in actual functionality; thresholds and exact data contracts are not defined in Figma.

### 8.6 Recent activity and upcoming exams

Recent activity white card 660×280, r12, border, padding24, gap8. Header 18/600 and right “View all” 13/600 primary. Four 612×48 rows, 32×32 powder-blue icon tile r8 with blue dot, title13/600, class/context12 muted, timestamp right aligned 12 muted. Fixtures: Attendance submitted / Class 8A / 10 min ago; Mathematics marks updated / Class 10 / 45 min ago; New student registered / Class 6 / 2 hours ago; Report cards published / Class 9 / Yesterday. No separators between rows in verified frame. Keep footer clear; fourth row sits close to source bottom. Do not hard-code relative timestamps as live data.

Upcoming exams white card 444×280, same border/r12/padding24, gap12. Header 18/600. Three 396×52 rows with 48×48 sand date block r8, day Jakarta18 bold/month10 semibold, gap12 to details. Fixtures: 08 DEC Mathematics / Class 10 · 10:00 AM; 10 DEC English / Class 8 · 10:00 AM; 12 DEC Science / Class 9 · 10:00 AM. Footer link “View examination schedule →” 13/600 primary. Data note “Illustrative school data · Academic session 2026–27” Inter12 muted at bottom. Real dashboard data must come from the authorized school, not these fixtures.

## 9. Responsive implementation guidance

**Verified reference viewports:** Landing 1440 and partial 390; Login 1440 and complete 390. Request Demo, confirmation and School Admin have no reviewed mobile/tablet frame. No breakpoint variables or exact fluid transitions were specified. The following is a recommended implementation strategy, not a claim that these states were designed. Keep breakpoint values configurable and visually test against existing source at 1440/390.

| Range (proposed) | Public pages | Auth | Admin |
|---|---|---|---|
| ≥ 1200px | 1200px max container; preserve desktop 2-column/3-card compositions where they fit | 2-column layout if both form/story fit | 248px sidebar; KPI 4 columns when content fits; dashboard 660:444 proportion |
| 768–1199px | 32–48px gutters; shrink columns and use wrap; stack when minimum text/card widths fail | Keep two panels only if form and panel remain readable; otherwise single column | Reduce padding to 24; KPI 2×2; stack chart/insights and lower cards if needed |
| ≤ 767px | 24px gutters (390 source); single column, menu control, stack features/cards, trust items wrap, footer wrap; hero 38/53 per mobile draft | Single-column verified layout; story hidden; fields full width up to 420; scroll safely | Sidebar becomes accessible collapsible/drawer navigation (undefined state); one/two KPI columns depending on width; single column cards, chart scales |

These are provisional, not hard product requirements. Avoid fixed content heights on mobile, prevent horizontal scrolling of the whole viewport, use natural wrapping and flexible sizing. Maintain reading order: feature copy then preview when stacking (even when desktop preview is on left; accessibility-friendly recommendation). At mobile, keep public CTA labels and observed intrinsic sizing unless viewport requires fit; don't invent a new colour theme. Admin content should remain usable at 320px but no separate mobile design is claimed. Verify zoom and font scaling. For the incomplete landing mobile frame, use existing visual language to adapt below-fold sections without introducing new sections; the exact result needs review. No sticky/fixed nav or header behavior was specified; default to ordinary document flow unless project requirements say otherwise.

## 10. Assets and visuals

No image-fill nodes were detected in the inspected landing, mobile draft, request demo, confirmation, login desktop/mobile or School Admin overview. Their previews, charts and branding are built from Figma text, shapes, and frames. Therefore no stock photography, hero raster illustration, icon pack or external illustrations are required for faithful reproduction. No need to export entire UI as images.

| Asset | How to reproduce |
|---|---|
| BrandMark | CSS/SVG primary 28px circle plus Inter wordmark; text remains text; accessible brand name |
| Marketing product previews | Semantic card layouts, synthetic labels, simple bars/pills; do not use actual school records |
| FAQ plus, select down caret, checkmarks and link arrow | Simple glyph or equivalent restrained inline vector matching source; decorative icons hidden from screen reader if label exists |
| Admin nav dots, activity indicator, avatar and monogram | Basic shape plus initials, no photo |
| Chart bars/grid | CSS/SVG or existing chart library styled to match measurements; readable labels and data alternative |
| Fonts | Plus Jakarta Sans weights 600/700; Inter 400/600; acquire licensed font assets separately; match Figma font metrics |

If a coding agent needs a visual source, use the exact Figma links in section 1. Screenshots were inspected but are not bundled; this file is self-contained as a design specification. Do not use temporary Figma asset URLs, access tokens or session IDs in application code. Do not download or send school/student records for asset generation.

## 11. Interaction and routing contract

No prototype reactions were present; distinguish what controls suggest from what is actually defined. The following route names are illustrative only and may be mapped to the real project router. No new API paths are prescribed.

| Visible UI | Expected/recommended behaviour | Undefined in design |
|---|---|---|
| Public brand / Back to home | Navigate to landing | Exact route |
| Log in | Navigate to authentication | Route name |
| Book a demo / See Classwise in action / Book your tailored demo | Demo request flow is the likely destination | Exact mapping for each CTA; no public interactive demo exists in scoped frames |
| Explore features | Scroll/link to Core workflows | Anchor/scroll behavior |
| Platform, Solutions, Resources, Pricing | Use only approved existing destinations; otherwise record as unresolved | Actual pages, dropdowns, pricing |
| See how insights work | Link to approved informational destination or section | Destination |
| FAQ plus | Keyboard-operable expand/collapse once approved answers exist | Answers, open policy, animation |
| Request demo fields | Input, required checks on first four, email format; optional last two | Role options, ranges, backend validation, errors |
| Request a demo | Submit to existing service; prevent duplicate submission; show confirmation on success | Endpoint, loading/error state, response schema |
| Privacy / Security / Contact / Help | Real approved routes; no fake links or claims | URLs/content |
| Login email/password, Show | Semantic inputs, password masking/toggle | Validation messages/credential policy |
| Sign in | Authenticate with authorized service and role-based routing | Server contract, paths, session strategy |
| Forgot password | Recovery flow, neutral account-existence-safe messaging | Separate designs and recovery backend |
| Admin nav | Link to actual authorized modules, active state tracks route | Out-of-scope module implementations |
| Search workspace / ⌘ K | Search affordance; implement only approved school-scoped search | Results, command palette, keyboard binding |
| Academic session / date | Display selected context; change only via existing approved functionality | Selector/calendar, date range logic |
| Quick action | Trigger approved action menu or destination | Menu actions and layout |
| Review all insights, View all, View examination schedule | Navigate to the relevant existing module | Exact destinations |
| Admin avatars and school identity | Show current authorized user/school | Account/school switcher, menu, logout state |
| Chart / Last week | Display attendance context | Hover tooltip, range switch behavior |

Never infer that a marketing preview is a live interactive school demo. Do not implement new functionality solely because a visual card contains a button-like pill. All data retrieval and authorization should be school-scoped and role-checked on the backend; frontend hiding alone is not security. AI insights need human review, and public pages must not expose sensitive academic data. No frontend or API implementation code is included here.

## 12. Accessibility, engineering details and acceptance checks

Recommended implementation requirements (not Figma states): use semantic landmarks, one page H1, logical heading hierarchy, real anchors/buttons, explicit associated form labels, required indicators accessible to assistive technologies, useful autocomplete (name/email/organization/current-password where appropriate), keyboard focus with visible outline, accessible Show/Hide button and aria state for accordion/drawer. Provide accessible form error text, announced submission status, prevent duplicate submits, preserve typed input when safe, honour reduced motion. Do not use placeholder as sole label. Maintain contrast to WCAG AA; check actual foreground/background pairs, focus/disabled/error states. Avoid using colour alone for success/error. Chart data must have text alternative. No exact hover, focus, disabled, error, loading, skeleton, empty, or expanded visual variants were found; derive minimal token-consistent states and document them before treating them as approved. Do not introduce flashy animations.

Suggested frontend component organization (conceptual, not code): shared brand and tokens; public header/footer, marketing section container, eyebrow, buttons, preview surfaces, FAQ item; form field/select and submit variants; auth shell, auth field, auth panel; app shell, sidebar, nav item, topbar, page heading, statistic card, chart, insight, activity and exam row. Share foundations without forcing the 100px public buttons into internal app UI. Reuse existing project stack and router; this is framework-agnostic and does not mandate a new dependency.

### Acceptance checklist

- [ ] At 1440px, compare each of the four desktop pages plus confirmation to its exact Figma frame. Match section order, palette, spacing, typography, logo and component variants, rather than generated artwork.
- [ ] At 390×844, login matches the verified mobile frame, with no story panel. At 390px, landing hero matches known draft values; remaining layout explicitly reviewed as adaptation.
- [ ] Public header/footer and all shared controls reuse the same visual primitives, with correct page-specific actions.
- [ ] Landing retains all ten sections; no invented client endorsements; marketing previews use synthetic data.
- [ ] Request form contains exactly the six observed fields and correct required markers; confirmation occurs only on successful accepted submission.
- [ ] Login has no role selector or self-service signup; password toggle and recovery control are keyboard accessible; auth is server-authorized.
- [ ] Admin shell uses verified 248px sidebar/72px topbar at reference; active Overview; 4 KPI cards; attendance, insights, activity, exams, data note; dot-based nav not generated icon-heavy variant.
- [ ] Charts, numbers and illustrative dates are clearly test fixtures until backend integration; no individual real student information exposed.
- [ ] No text clipping, overflowing cards, overlapped footer, or inaccessible fixed-height content. Known source overflow is corrected by natural text wrapping, not by changing brand direction.
- [ ] Test keyboard, focus, screen-reader labels, contrast, zoom, short-height viewport, and responsive overflow. Record any necessary deviations from Figma.
- [ ] Missing routes/content/states below are resolved or explicitly deferred; no fake success, dummy links presented as working, or unauthorized features.

## 13. Unresolved decisions and boundaries

| Item | Resolution status |
|---|---|
| Public route map, pricing and resources, contact/privacy/security content | Not defined in inspected frames |
| Trust-strip institution names and product claims | Illustrative; verify before publishing |
| FAQ answers, menu open states, CTA destinations | Not defined |
| Request dropdown options, submission API, failure/loading states, consent/privacy policy | Not defined |
| Login errors, recovery/reset/activation designs, account/session policy | Not defined |
| Admin search, quick-action list, account menu, school/session switching, filters | Not defined |
| Actual school data, threshold rules, chart/date data, authorization contract | Not defined by design |
| Login decorative chart eight bars versus five weekday labels | Visual inconsistency in source; do not infer quantitative mapping |
| Landing benefit/step body overflow | Observed; recommended natural wrap and card height adjustment |
| Request Demo, confirmation and Admin mobile/tablet layouts | No source frames inspected; recommendations only |
| Complete landing mobile | Explicitly work in progress; only hero/draft documented |
| Hover, focus, disabled, error, loading, empty and transitions | No explicit designs or prototype reactions found |
| Other Classwise modules | Out of scope; use their own Figma references when implementation expands |

**Final instruction to coding agent:** reproduce the observed Figma design first; keep all unresolved decisions separate and configurable. If an implementation needs visual changes, new functionality, or content beyond this document, document the proposal rather than quietly redesigning Classwise. Do not treat sample academic numbers, organization names or generated mockups as production evidence. This handoff is the source of truth for the four scoped page designs as inspected on the revision date; future approved Figma changes supersede it and should be reflected in a new revision.
