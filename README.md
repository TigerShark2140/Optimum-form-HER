# Optimum Form HER

Optimum Form HER is an independent, privacy-first fitness and wellbeing app for women. It shares the engineering foundation of Optimum Form while developing its own training identity, features, data and release lifecycle.

## Product principles

- Dark interface with an electric-pink accent identity.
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

Aerobics and Yoga include guided programmes, movement instructions, adaptations and locally saved session history. Completed sessions contribute to the overall workout and progress history.

## Release checklist

The full deployment and physical iPhone acceptance checklist is in [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).

## Release hosting

The static release workflow is prepared for GitHub Pages and deploys only from `main`. Before the first release, enable **Settings → Pages → Build and deployment → Source → GitHub Actions**. A successful deployment provides the HTTPS address used for Safari installation. Development branches do not publish the app.

## Privacy and storage

All app records remain on the device by default. Encrypted Backup & Restore is available for moving or safeguarding local records. The Photo Library access PIN is device-specific and is not included in backups.

HER uses its own IndexedDB database name and service-worker cache so it cannot overwrite Optimum Form's local data when both apps share a browser origin.

## iPhone compatibility and final acceptance

The intended first test device is the iPhone 12 mini running iOS 27.2.1 in Safari. The app uses relative paths so it can run under the repository's GitHub Pages subpath. This is a compatibility target, not a claim of completed physical-device certification.

Before launch, install the deployed HTTPS build from Safari and verify:

- The pink Home Screen icon, standalone launch, portrait layout, safe areas and bottom navigation.
- Complete onboarding and save records in Workout, Kegel, Aerobics, Yoga, Schedule, Nutrition and Progress.
- Close and reopen the Home Screen app and confirm saved records remain.
- Launch once, enable Airplane Mode, then reopen and navigate the cached app shell.
- Test timers and screen-awake behaviour during Workout, Kegel, Yoga and Aerobics sessions, including background/resume.
- Test the photo-library PIN, encrypted backup export, and a safe test restore.
- Check date/time controls, file selection, keyboard scrolling, sound cues and small-screen layout.

Browser-based CI verifies code and static assets but cannot replace this physical-device acceptance pass. Browser storage can be reclaimed by iOS; keep encrypted backups outside Safari.

## Development

Work on the `development` branch. Validate JavaScript module syntax and run the smoke tests with:

```sh
node --test tests/*.test.mjs
```

Do not install HER on a personal device until the pink SVG app icon and the 180×180 Apple touch icon are both verified in the deployed build.
