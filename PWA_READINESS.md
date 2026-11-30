# PWA Readiness

Tested locally on 2026-11-29. Changes are not deployed by this task.

## Implemented

- One registration owner for landing and workspace; no localhost unregister conflict.
- Settings show installation options, connectivity and actual offline cache readiness.
- Update checks do not reload a user's unsaved project automatically.
- Core assets, manufacturer logos and existing-version PDF/Excel dependencies are bundled.
- Private API and authorization-bearing responses are excluded from caching.
- Only AirCalc caches are removed during upgrades.
- Current mobile/desktop installation screenshots and standard application icons.
- Existing manifest id is intentionally preserved to avoid a second installed app identity.
- Local development enables registration with ?pwa-test=1; production HTTPS enables it normally.

## Verification

- npm run build: 15 JavaScript files passed.
- npm test: 72 test files passed.
- node scripts/pwa-browser-test.js: Chromium offline reload, retained local storage,
  identical online/offline shared-engine calculations, PDF/Excel library generation,
  and 390px mobile overflow checks.
- Evidence is generated under dist/pwa-browser-report.json and dist/pwa-offline-mobile.png.
- Browser testing uses a disposable profile and closes its browser and local server.

## Release Checks Still Required

- Deploy these files over HTTPS and check that sw.js is not served as HTML.
- Install on a real Android device and iPhone/Safari; test launch and airplane mode.
- Check complete report/quotation PDF downloads and pagination on physical devices.
- Authentication, cloud sync and cloud AI need connectivity.
- Browser storage can be evicted; a local saved project is not a guaranteed backup.
- Remote web fonts may fall back to available system fonts offline.

This is not an engineering compliance certification or a guarantee of cloud-service availability.
