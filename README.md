# Optimum Form HER

Optimum Form HER is an independent, privacy-first fitness and wellbeing app for women. It shares the engineering foundation of Optimum Form while maintaining its own product identity, local data, offline cache and release lifecycle.

## Product principles

- Dark interface with electric blue as the default accent; violet, green and orange are also available.
- Offline-first and local-device storage; no mandatory account or cloud service.
- Independent HER database and service-worker cache, separate from Optimum Form.
- Individualized recommendations rather than assumptions that all women have the same needs.
- Training, recovery, nutrition, scheduling and progress are designed as connected parts of one system.
- Accessibility, safe movement adaptations and user control are core requirements.

## Training centres

- Workout Centre: strength, calisthenics, equipment training, mobility and recovery.
- Kegel Training: pelvic-floor strengthening and relaxation with adjustable sessions.
- Aerobics Centre: low-impact cardio, dance-inspired movement, endurance and intervals.
- Yoga Centre: gentle, mobility, balance, strength and restorative practices.
- Nutrition Centre, My Schedule and My Progress support the training centres.

Aerobics and Yoga include guided programmes, movement instructions, adaptations and locally saved session history. Completed sessions contribute to the overall workout and progress history.

## ChatGPT Coach Plan

The Coach Plan screen accepts a plan supplied by the user for local import and use. It is not a live ChatGPT conversation, does not connect to an AI service, and does not require an API key.

## Release and hosting

The full deployment and physical iPhone acceptance checklist is in [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).

The GitHub Pages workflow deploys only from `main` and asks GitHub Actions to enable Pages automatically during deployment. If GitHub denies that request for lack of repository-administrator permission, the owner must enable **Settings → Pages → Build and deployment → Source → GitHub Actions** and rerun the deployment. Merging an approved candidate to `main` creates a hosted validation build; because this repository is public, the URL may be publicly reachable. Do not announce or treat the app as launched until the physical-device acceptance checks and final launch decision are complete. Development branches do not publish the app.

## Privacy and storage

App records are stored on the device by default. Encrypted Backup & Restore is available for moving or safeguarding local records. The Photo Library access PIN is device-specific and is not included in backups; it is an access barrier, not encryption of photos at rest.

HER uses its own IndexedDB database name and service-worker cache so it does not overwrite Optimum Form's local data when both apps share a browser origin. Browser storage can still be reclaimed by iOS; keep encrypted backups outside Safari.

## iPhone compatibility and final acceptance

The intended first test device is the iPhone 12 mini running iOS 27.2.1 in Safari. Relative paths allow the app to run under the repository's GitHub Pages subpath. This is a compatibility target, not a claim of completed physical-device certification.

After a controlled HTTPS deployment, install from Safari and verify the app icon, standalone launch, portrait layout, safe areas and bottom navigation. Then test onboarding and saved records in Workout, Kegel, Aerobics, Yoga, Schedule, Nutrition and Progress; workout and movement timers; screen-awake behaviour; background/resume; Airplane Mode/offline relaunch; photo-library PIN; encrypted backup and safe test restore; date/time controls; file selection; keyboard scrolling; sound cues; and small-screen layout.

Browser-based CI verifies code and static assets but cannot replace physical iPhone acceptance.

## Development

The active working branch is `development`; `main` remains the production branch and is not changed without explicit release approval.

Run the automated tests with Node.js 22 or later:

```sh
node --test tests/*.test.mjs
```

Do not describe the app as launch-ready until the release checklist and physical-device acceptance are complete.
