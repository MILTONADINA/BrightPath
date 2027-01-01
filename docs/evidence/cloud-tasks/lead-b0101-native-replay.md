# b0101 native-replay: Sending the phone's stored intents: attendance date bound, and onto dev (P4-35) (P4-35)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-native-replay-20261231 at a2fcdaee3a (joined with dev a9a6d453e8 on 12-31; backend sync and attendance tests compared with dev by name: nothing red that dev does not have). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-native-replay`. Report `docs/evidence/cloud-reports/b0101-native-replay-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: your branch stands at origin/feature/cloud-b1231-native-intents-replay (7bc51709b4), which contains the accepted lift 79678e32dc. Its report is docs/evidence/cloud-reports/b1231-native-intents-replay-report.json; read missing and needed.

## The task
Done already, do not build again: the school-day bound on a stored attendance intent, the capture grant read again in the write, the README line about the retention value (30 days, set at deployment, no default in code), the join with dev.
1. No screen of the phone uses the typed intents yet: `apps/flutter/lib/features/attendance/screens/attendance_intent_save.dart` (markAttendanceIntent, correctAttendanceIntent) has no caller. Make the register screen save through them: a new register through mark, a register that was loaded from the server through correct with the version the teacher saw. The old queue stays readable, so that work already stored on a phone is still sent; nothing new is written to it for attendance.
2. Decided (PROVISIONAL): while the server answers "not configured" the phone keeps the intent and says "Saved on this phone. It will be sent later."; it never falls back to another route.
3. A refused or conflicted intent is shown with its plain reason in the saved-work list, never dropped; a second send of the same intent has one effect, also after the app was closed between.
4. The Dart client is not regenerated (BM-341). iOS and Android only.
AC1. Widget test over the real register screen and the in-memory store: a teacher marks a class without a connection, the app is rebuilt, the connection returns, one request is sent and the screen says saved.
AC2. The same with an answer "refused": the mark stays visible with the reason.
AC3. Two presses on save give one stored intent.
