# Release readiness checklist

This checklist applies to the Optimum Form HER static, installable PWA. Passing automated tests is not equivalent to launch approval.

## Release gate and controlled deployment

- [ ] Review the draft pull request and confirm its head is the intended release candidate.
- [ ] Confirm GitHub Actions reports JavaScript syntax checks, all automated tests and static release-artifact packaging as successful.
- [ ] Confirm the pull request is mergeable and has no unresolved review issues.
- [ ] Obtain explicit release approval before merging the candidate to `main`.
- [ ] Confirm GitHub Pages is enabled with Source set to **GitHub Actions**. The deployment workflow requests automatic enablement; if GitHub denies it for lack of administrator permission, the repository owner must set this in Settings → Pages → Build and deployment.
- [ ] Merge the approved candidate to `main` to create the controlled HTTPS validation build. The site may be publicly reachable depending on repository visibility; do not announce it as launched.
- [ ] Confirm the Pages deployment succeeds and the app, manifest, icons and service worker load from the correct repository subpath.

## Physical iPhone acceptance

Use the iPhone 12 mini running iOS 27.2.1.

- [ ] Open the validation URL in Safari and choose Share → Add to Home Screen.
- [ ] Confirm the electric-blue app icon, app name, standalone launch, portrait layout, safe areas and bottom navigation.
- [ ] Complete onboarding and verify settings persist after closing and reopening the Home Screen app.
- [ ] Save and reload representative records in Workout, Kegel, Aerobics, Yoga, Schedule, Nutrition and Progress.
- [ ] Run a workout and test set logging, rest countdown, Tempo Coach, pause/resume, background/foreground and screen-awake behaviour.
- [ ] Run a Kegel session and test phase cues, pause/resume, screen-awake behaviour and recovery after closing/reopening.
- [ ] Complete an Aerobics session and a Yoga session; verify instructions, timers, completion records and recovery after interruption.
- [ ] Load the app once, enable Airplane Mode, then relaunch and navigate the cached app shell.
- [ ] Export an encrypted backup to Files. Verify a safe test restore without risking the only copy of important data.
- [ ] Confirm privacy PIN behaviour and understand that the PIN is an access barrier, not encryption of photos at rest.
- [ ] Test small-screen scrolling, keyboard input, date/time controls, file selection, audio cues and accessible text settings.
- [ ] With VoiceOver enabled, verify screen changes announce the new section, Kegel phase changes are announced without a spoken update every second, and all controls have understandable names.
- [ ] With a hardware keyboard where available, verify the skip link and visible focus indicators work and screen changes move focus into the new main content.
- [ ] Enable reduced-motion preferences and confirm animated guidance remains understandable without motion; check layout at 320 px and 375 px widths.

## Data and privacy

- Records are stored locally in HER's own IndexedDB database. No mandatory account or cloud service is required.
- HER's service-worker cache is independently named and scoped from Optimum Form's cache.
- iOS may reclaim browser storage under device storage pressure. Keep encrypted backups in Files or another location outside Safari.
- Backup passphrases cannot be recovered. Keep them separate from the backup file.
- Deleting app records does not remove the offline app shell.
- Verify the ChatGPT Coach Plan import workflow using a local sample plan; it is a manual import workflow, not an AI chat or API connection.

## Launch decision

- [ ] All automated and code-review checks are complete.
- [ ] All physical iPhone acceptance checks pass.
- [ ] Any defects found during device testing are fixed and re-tested.
- [ ] The owner explicitly approves the final launch decision.

Only after these items are checked should HER be described as launched.
