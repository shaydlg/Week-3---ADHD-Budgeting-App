# ADR-0018: Recurring bills surface at the start of their due month, and paying one reads as "done this month"

## Date and status
December 8, 2026. Accepted. Refines the presentation of T27 (recurring
roll-forward) and T26 (inline undo of mark-paid). Builds on ADR-0017 (reminders
delivered in-app, computed on read) and relates to ADR-0012 (safe-to-spend
reserve-and-release). Supersedes nothing; it changes how recurring bills are
*shown*, not how they are stored.

## Context
When a recurring bill is marked paid, T27 rolls it forward: the app inserts the
next occurrence as a fresh "upcoming" bill at its next due date
(`markBillPaidAndRollForward`). That roll-forward is correct and stays. The
problem was what the user *saw* the instant they paid.

Before this change, the newly created next occurrence appeared in the main
"Bills" list straight away. So paying December's rent made January's rent pop up
immediately, in the same place, looking identical. For anyone, that is confusing
("wait, did my payment even go through?"). For an ADHD user, it is worse: the
relief of finishing a task is snatched away and replaced with next month's
obligation as fresh worry, with no sense of having crossed anything off. The app
promises calm and no shame (MVP vision, COGA "Content Usable"); surfacing future
months the moment you act is the opposite of that.

Shay's insight framed the fix: marking a recurring bill paid should feel like
ticking off a recurring task in Google Tasks. You get the satisfying "done for
this cycle" moment now, and the next occurrence quietly waits until it is
actually relevant, without being lost.

Two forces pull in opposite directions and both must be honored:
- **Relief now.** Finishing this month's bill should feel finished, not instantly
  re-opened.
- **Pay-early is real.** People with irregular or front-loaded income often pay
  the coming month's bills the moment a paycheck lands at the *start* of that
  month. The next occurrence must be reachable, not deleted or buried.

## Options
- **A. Defer the next occurrence's *visibility* until the 1st of its due month;
  keep it one tap away in a collapsed "Coming up later" section (chosen).** The
  roll-forward is unchanged, so nothing is lost and no migration is needed. A
  bill whose due date is in a *later calendar month than today* is held in a
  collapsed section; a bill due *this* calendar month, or overdue, stays in the
  main list. On the 1st of the due month it moves into the main list on its own.
  The rule is a pure function, unit-tested, in `src/lib/reminders.ts`.
- **B. Hide the next occurrence for a fixed number of days (e.g. 30).** Rejected:
  a day count does not line up with "when my paycheck lands," which is tied to
  the calendar (the 1st), not to "30 days after I paid." A monthly bill paid
  early would also drift the hidden window. The month boundary is the thing users
  actually reason about.
- **C. Do not create the next occurrence until the current one is near due (defer
  the *write*, not just the view).** Rejected: it re-opens the settled T27
  roll-forward behavior and the reserve-and-release coupling, needs a background
  job to materialize occurrences on a schedule (which ADR-0017 deliberately did
  not build yet), and risks a recurring bill silently not existing. Deferring
  only the *view* is reversible and keeps one source of truth in the database.
- **D. A calendar / month-grid view.** Out of scope (noted as a future
  enhancement). It is a larger surface and not needed to deliver the relief.

## Decision
**Defer the next occurrence's visibility, not its existence, and make paying a
recurring bill read as "done for this cycle."**

1. **Roll-forward stays (T27).** Recurring bills still reappear at their next due
   date as a real "upcoming" row. Nothing about the write path changes.
2. **"Now" vs "later" is pure, tested logic.** `billTiming(dueDate, todayISO)`
   returns `"later"` when the due date is in a later calendar month than today,
   else `"now"`; `bucketBillsByTiming` splits a list into the two. It lives in
   `src/lib/reminders.ts` (already in the coverage gate in `vitest.config.ts`),
   mirroring the `budget.ts` / `reminders.ts` style, touches no database, network,
   or screen, and is covered by unit tests including the year-boundary case
   (January next year is "later" than December this year) and a malformed-date
   fallback to `"now"` (a bad value never hides a bill).
3. **"Coming up later" disclosure.** Rather than a top-level section, the "later"
   bucket is a quiet, fully-collapsed disclosure at the foot of the Bills card
   (`ComingUpLater`), below the add-bill and reminder-settings actions and under a
   divider. This keeps the daily dashboard to the few sections that matter now.
   The closed toggle names the count (so nothing relies on memory, COGA); opening
   it lets a user pay early. It is rendered only when something is waiting.
4. **"Paid for [Month]" confirmation.** A paid recurring bill shows a calm
   success tag naming the cycle it cleared (e.g. "Paid for December", via
   `cycleMonthLabel`), plus a gentle crossed-off treatment on the name. The tick
   is an icon and the meaning is in the words, so nothing rests on color alone
   (WCAG 1.4.1). A one-off bill keeps the plain "paid" tag.
5. **Inline undo is kept (T26), not a timed toast.** The "Undo" control stays
   visible for as long as the bill is paid. A vanishing timed-toast undo is an
   accessibility anti-pattern (WCAG 2.2.1 Timing Adjustable; hard to reach with a
   screen reader) and contradicts this app's no-time-pressure principle. The
   clear paid state makes the undo read sensibly.

## Layers and scope (governance receipt)
- **Presentation only, plus pure domain logic.** The change touches
  `src/app/dashboard/page.tsx` and `BillItem.tsx` and adds `ComingUpLater.tsx`
  (presentation), and adds pure functions to `src/lib/reminders.ts` (domain). No
  UI reaches the database
  directly; reads stay in the server component under RLS, writes stay in the
  existing `reminder-actions.ts`.
- **No new data, no migration, no new server action.** The security-owned
  `actions.ts`, `plaid-actions.ts`, and all `supabase/migrations/*` are untouched.
  No new user input reaches the server, so the attack surface is unchanged;
  existing RLS and input validation still apply (secure-coding skill: no new
  control needed, so no new @security scenario).

## Consequences
- Paying a recurring bill now gives a clear "done this month" moment and does not
  push next month into view; next month appears on its own on the 1st.
- **Budget math is deliberately unchanged, and this is the open item.**
  Safe-to-spend still reserves *every* unpaid bill, including deferred ones
  (ADR-0012 reserve-and-release). So a bill hidden in "Coming up later" is still
  subtracted from safe-to-spend. That is the safe default (it never lets someone
  overspend money that is spoken for), but it means the headline number can
  reserve money for a bill the user cannot currently see in the main list.
  Whether a deferred bill should reserve now, or only once it surfaces, is handed
  to the reserve-and-release work (T61-T63) to decide deliberately; this ADR does
  not change it.
- "Today" is the server's UTC date, matching how due dates are stored and how
  ADR-0017 computes reminders, so the month boundary is consistent across the app.
- Reminders (T24) are unaffected: they only fire within the lead-day window (a few
  days), which is always inside the current month, so a deferred next-month bill
  never has a live reminder before it surfaces.
