# Current State

Last updated: 2026-10-12

## Working Features

- Telegram Mini App auth with automatic user provisioning. Signed `initData`
  is accepted for up to 86400 seconds with 60 seconds of clock skew; expired
  authorization asks the user to close and reopen the Mini App.
- Explicit gender onboarding blocks the main app for new or existing users whose gender is still `null`.
- Dev auth fallback for local browser testing.
- Plan cards and the gym picker load compact summaries. The plan editor loads sets on demand, and an active workout retains local set edits across tab switches.
- Plan creation wizard with modal exercise picker and set editor.
- In plan creation, adding a set copies the previous set's type, target weight, and target reps.
- Plan exercises can be reopened from the wizard summary and edited in place.
- Plan exercises can be reordered in the wizard summary by dragging a handle.
- Exercise drag reorder temporarily disables Telegram vertical swipes to prevent Mini App collapse.
- The plan exercise summary keeps fixed-height cards and auto-scrolls while dragging through long lists.
- Active workout screen with editable exercises and sets. The single active workout is restored after a WebView reload; starting the same plan returns it, while starting another plan replaces only that unfinished workout. When no workout is active, the Gym tab can open a plan picker and start a workout directly. Exercise cards are independently collapsible, the first card opens initially, and a palette-aligned indicator marks exercises whose sets are all complete.
- Workout completion updates the linked template in the same backend transaction and is idempotent. Active workout cancellation discards the session without adding to history or updating the template.
- Empty actual workout fields remain `null`; incomplete sets may omit actual
  repetitions, while completed sets and template targets require positive
  integer repetitions with Russian validation feedback.
- History loads on entry in pages of 20 with «Показать ещё». Calendar range and progress requests have independent retry controls.
- History keeps the plan name captured when a workout starts, so later template renames or deletion do not rewrite old cards.
- History starts with a compact six-week month calendar. Completed workout days use dot markers; horizontal swipes or arrow controls change months without filtering history.
- History workout cards show the source plan name instead of a generic stats icon.
- The Plans tab replaces the former four-metric summary strip with a static Monday-Sunday current-week calendar.
- Completed workouts are marked by local start date; adjacent-month days remain visible but muted.
- The shared summary strip is no longer shown on Gym or History.
- Per-exercise progress from working sets.
- Progress keeps separate session-backed entries when the same exercise is
  trained more than once on one day.
- Persistent icon-over-label bottom navigation is gender-aware: men have three primary tabs, while women also have `Цикл`.
- The female-only `Цикл` screen is currently a no-data placeholder.
- User JSON export/import remains supported by frontend logic and API, but its controls are temporarily hidden from the History UI.
- The profile menu allows gender changes and provides admins a client/admin interface switch outside the primary navigation.
- Admin exercise management with predefined muscle group selection.
- Exercise hiding instead of hard delete as the preferred catalog flow.
- Completing or deleting a workout updates loaded history cards and calendar markers in place. The client keeps open history pages and refreshes the exercise filter when its options may have changed.

## Recent UI Work

- Dark mobile-first design using the project palette.
- Bottom tabbar with iPhone safe-area handling.
- Plan wizard modal with internal scroll containers.
- Modal attempts to account for Telegram viewport height and keyboard resizing.
- Plan and workout-picker modals trap keyboard focus, support Escape, and
  restore focus to their opening controls.
- When an editable field is focused or keyboard viewport shrink is detected, the bottom tabbar is hidden. The Gym start and finish actions stay at the bottom of the visible viewport. Gym sheets support Telegram Back and explicit dismissal in the web UI.

## Known Risks / Watch Areas

- Telegram iOS WebView viewport behavior is tricky. Modal height should be retested on real iPhones after every layout change.
- History calendar horizontal swipes and vertical page scrolling still need real-device QA in Telegram on iOS and Android.
- Gender onboarding, the profile popover, and both three-tab and four-tab navigation need real-device Telegram QA on iOS and Android.
- `apps/web/src/App.tsx` is getting large. Future feature work may benefit from splitting panels/components.
- SQLite is acceptable for v1 VPS deployment, but backups and migration discipline matter.
- The active-session uniqueness migration intentionally fails if production already contains duplicate active sessions; inspect and resolve such rows from a verified backup before retrying deployment.
- Session snapshot/index migrations are covered by legacy-row backfill,
  SQLite query-plan integration tests, and the tested production migration
  command with backup verification.
- Local browser behavior may differ from Telegram Mini App behavior.
- A Telegram WebView kept open for longer than 24 hours will receive an auth
  expiry screen on its next API request and must be reopened to obtain fresh
  `initData`.

## Operational Notes

- Production deployment is documented in `docs/ai/production-runbook.md` and
  uses Node.js 22. `scripts/deploy.sh [branch]` defaults to `main`, rejects
  dirty/concurrent deployments, and stops the API before updating the shared
  checkout and dependencies. It performs checks/build, verified SQLite backup,
  migrations, restart, and health verification; failures leave the API stopped.
- `npm run lint` checks API and web TypeScript, floating promises in production
  code, React Hooks, and JSX accessibility.
- Build runs Prisma client generation before API TypeScript compilation.
- If API fails after deploy, check:

```bash
sudo systemctl status nocapgym-api --no-pager
sudo journalctl -u nocapgym-api -n 100 --no-pager
```

## Current Focus

- Stabilize mobile Telegram UX.
- Keep documentation compact and update `docs/ai/current-state.md` after meaningful feature or deployment changes.
