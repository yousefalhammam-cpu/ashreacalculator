# Roadmap review and implementation

Source: https://app.notion.com/p/423398387ad0815a8568e0d1f25f6110

## Confirmed product decision

On 2026-11-29 the owner confirmed: keep the platform free and prepare future
plans without activating paid restrictions. Guests retain one updateable local
project. A free signed-in account permits multiple projects; cloud sync requires
connectivity and a configured service. Existing projects must not be deleted.

## Implemented in this delivery (local, not deployed)

- Replaced temporary-free/unrestricted copy on the main landing page with the
  actual guest/account distinction, in Arabic and English.
- Added pricing.html, pricing.css and pricing.js: current free access versus
  explicitly unavailable proposed Pro/Team packages. No checkout, final prices,
  paid entitlement or promised release date.
- Linked plans from both landing pages and the application's free settings area.
- Corrected settings access copy to include the guest project limit.
- Added an explicit preliminary-estimation notice to client quotation exports;
  clarified the existing technical-report limitations. No formula changed.
- Updated the service worker cache and precache for the new page.
- Added bilingual/access-copy regression tests and a --pricing browser audit.

## Existing foundations observed, not new completed roadmap items

- Open-access policy and guest project limit already exist in modules/plan.js.
- Authentication, project sync and collaboration foundations exist. This does
  not establish that production login, team roles or sync pass end-to-end tests.
- GA4 tag and some usage events exist. No analytics dashboard or conversion
  funnel was verified in this delivery; paid conversion is inapplicable today.
- Equipment source evidence and catalogue tests exist. Source completeness is
  not universal; product families are not exact verified model selections.
- Technical report limitations already exist. Automated regression tests are
  not a claim of ASHRAE certification or final design compliance.

## Remaining ordered implementation work

1. Capture current real report/quotation samples with fictional customer data;
   remove misleading screenshot labels on the older landing page.
2. Audit actual mobile design, quotation, authentication and PWA offline flows.
   Passing the new plans page at mobile size is not a full-app mobile audit.
3. Audit analytics consent/privacy and registration/export/save events. Measure
   free activation first; do not label free logins as paid Pro conversions.
4. Implement configurable quotation branding and safe starter project templates
   without silently changing engineering assumptions or overwriting a project.
5. Design server-enforced team access and quotation sharing tokens before any
   client tracking or electronic acceptance is enabled.
6. Continue exact-model source verification and explicit missing-field reporting.
7. Implement payment/referral/supplier features only after business prerequisites.

## Owner/external prerequisites

- Provision a real domain mailbox and confirm the WhatsApp Business number.
  Do not replace existing working contact information with an invented address.
- Confirm future package scope and prices, merchant account, payment provider,
  webhook secrets, refund/tax policy and server-side entitlement design.
- Approve privacy and terms after review of actual data processing. Do not claim
  legal compliance from UI copy or a generic template.
- Obtain genuine user testimonials, permission to publish, supplier agreements
  and real material/labour prices. Never fabricate customer logos or stock data.

The multi-month roadmap is not complete. No paid limits, purchases, external
messages, supplier agreements or production deployment were activated here.

## Validation

- npm test: 65 passed, zero failed (full rerun with local networking permitted).
- npm run build: passed; explicit node --check also passed for app.js,
  pricing.js and the updated browser audit script.
- Browser screenshot audit attempted twice: Page.captureScreenshot timed out.
  Therefore visual approval remains pending; no screenshot pass is claimed.
- Notion roadmap received a dated execution note preserving all original tasks.
