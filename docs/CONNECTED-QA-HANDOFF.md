# Connected QA implementation handoff

Status: partial implementation, not compiled or manually verified. Branch feature/release-qa. Initial commit a0f5f6b65d877561395db28c7145078d488ce334. Companion backend work is tracked internally by the application team. GitHub Issues is disabled on this repository; this document is a temporary issue substitute.

## Objective
Retain standalone local recorder and add product-agnostic connected QA mode. Every deployment has independent assignments, changelog, briefing, executed code-level test results and manual case definitions. Testers drive the browser manually; no new browser automation engine. Preserve originating release and actual tested build separately; never falsely claim an older version was tested.

## Remaining tasks
- [ ] Validate existing connected-qa.ts, ConnectedQa.tsx, sidepanel entry point, recorder upload integration and export callback; run pnpm check, test, build and browser-specific builds.
- [ ] Connect using existing application session, scoped origin and CSRF protection; no stored passwords. Verify session expiry, impersonation (tester vs persona), tab/origin constraints and multipart upload authorization.
- [ ] Display product, version, commit, environment, tester, separate release assignments, plain-English briefing, change list, executed code-level test details and all manual cases. Preserve outstanding work across incremental deployments.
- [ ] Guide testers through persona/prerequisites, action and expected outcome, step pass/fail/blocked, failure notes, result submission and retesting. Detect changed build, recover interrupted runs, prevent duplicate submissions.
- [ ] Reuse recording engine, capture entire case, automatic screenshot per step and failure, network/console/interaction logs and DOM snapshots. Ensure screenshots flush before recording stops. Scope to test tab and exclude sensitive data and QA API traffic.
- [ ] Implement DOM picker with stable selector, data-testid/data-qa, component name if available, bounds, redacted markup and screenshot; React production metadata may be unavailable.
- [ ] Connected-only recording defaults: 720p, 8–12 FPS, VP9/VP8, 150–350 kbps, microphone off; benchmark legibility and size. Preserve standalone settings and OPFS buffering.
- [ ] Review/redact and explicitly consent before uploading; show upload progress, resumable chunking, retry, checksum and server acknowledgement. Keep local evidence until confirmation. Current implementation uses a single ZIP upload.
- [ ] Submit failed result immediately before upload, show evidence pending, backend creates linked defect and retest assignment. Keep GitHub credentials server-side.
- [ ] Update privacy documentation for connected mode; preserve offline mode and AGPL obligations.
- [ ] Test against matching backend feature branch using synthetic accounts: five release assignments, old/new tested build, pass/fail/blocked, duplicate submissions, interrupted upload, unauthorized access, and standalone regression.

## API pilot
Under /api/v1/qa: GET context, GET assignments/me, POST runs, POST runs/{id}/result, POST runs/{id}/evidence (multipart ZIP). Coordinate resumable protocol with backend before changing contract.

## Local test
Fetch and checkout feature/release-qa, pnpm install, pnpm check, pnpm test, pnpm build. Load the generated unpacked browser extension. Enable side panel, sign into a compatible local application, connect to active tab, select assignment and submit a test. See docs/CONNECTED-QA.md. No successful build or browser test has been confirmed. Open PR only when ready; do not merge without review.
