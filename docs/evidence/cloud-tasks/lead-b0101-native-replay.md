# b0101 native-replay: Sending the phone's stored intents: attendance date bound, and onto dev (J053) (J053)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-native-replay-20261231 at 9fcb87bf8c (finished parts of the earlier work; some of its last commits are an unchecked snapshot: read them before you trust them). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-native-replay`. Report `docs/evidence/cloud-reports/b0101-native-replay-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: your branch stands at origin/feature/cloud-b1231-native-intents-replay (7bc51709b4), which contains the accepted lift 79678e32dc. Its report is docs/evidence/cloud-reports/b1231-native-intents-replay-report.json; read missing and needed.

## The task
1. The attendance write that a stored intent reaches gets the same future-date bound as the online route: the school's own day, not the server's, and never a date after it. Red first, through POST /sync/intents and /batch.
2. BP_API_REPLAY_RETENTION_MS stays a deployment value with no default in the code. Decided (PROVISIONAL): the recommended value written in deploy/selfhost/README.md is 30 days (2592000000). Say in the same place that until it is set every send answers "not configured" and the phone keeps the work.
3. The phone shows a refused or waiting intent with its plain reason and never drops it; a second send of the same intent has one effect, also after the app was closed between.
4. Merge origin/dev once; generated files by their writers (openapi.json is stale for the two routes); the Dart client is not regenerated (BM-341).
AC1. With the value set: attendance taken offline by a teacher with a stored grant is sent once and shown as saved. With a grant that ended meanwhile it is refused and stays visible.
