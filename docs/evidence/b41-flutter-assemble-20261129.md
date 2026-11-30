# Batch 41 assembly (native app), 2026-11-29

Branch `feature/batch41-native-20261129`, on batch 39 (93e6412198). Pick list:
`tools/session-20261127/batch41-flutter-picks.tsv` (38 rows). Integrator only: no new behaviour.
Reading taken (clarification d): a pick whose conflict side already holds the same change plus a later
follow-up is "already present" and is skipped, so nothing a client receives changes.

## Picked, already present, left out (by source clone)

w-native-session-projection-and-wiring-1128: all five picked clean (4162f4a4cc, b2763c8c04, fd9fa8a127,
87848e741a, 311fe78382).

w-native-session-wiring-followups-1128: all six picked clean (712f0f228d, 14f586b9a3, b8750f623f,
ba9aeb519b, 341e4ee54b, 808e93fc4b).

w-native-failed-bind-refuse-1128: picked 4cb4d77f59, a6dda5a414, d6f762272f. Left out: c2580bf63c (touches
docs/architecture/ADR/; never picked).

w-flutter-batch-assemble-1129 (the same native session content, re-based on the dev tip):
- picked: cd1c2137a1, ac2bf3b934, c14605ee88
- already present, empty cherry-pick: bf343d357c, bd8bb77b0e, 915019e35c, 49f7d50c42, d5dea90e59,
  a43a6e9919, 1d74f56428, 5582bfbe6a
- already present, conflict, THIS side kept (it holds the same change plus the later follow-ups):
  c60c8e449d (mobile SDK projection; this side also has the numeric-enum guard), b132cf6546, 57738d2813,
  1af58fd872 (earlier form of the port and wiring tests), b99d248411 (this side's wire spec is a superset)
- conflict, left out: ee565ccc93 (failed bind refusal). The first-clone copy 4cb4d77f59 was already picked;
  the only content not carried was its edit to adr012_native_session_wiring_verification_test.dart (that
  file did not exist on this branch when 4cb4d77f59 applied, so the file was dropped from that pick and
  arrived later in old form with ac2bf3b934). Resolved in a separate commit: that file now equals
  c14605ee88's version. After it, `git diff c14605ee88 HEAD -- apps/flutter/lib/core/auth apps/flutter/test/core/auth`
  lists nothing.
- left out: 9019d55e26 (touches docs/architecture/ADR/; never picked).

w-fix-flutter-residuals-1129: all three picked clean (474a813c3d, dd63ec95be, 1d185e2b7d).
w-fixq-sdk-enums-1128: all three picked clean (0a2c473bef, c53af3429e, 43b383ba62).

## Conflicts and resolutions
Cherry-pick of 4cb4d77f59: modify/delete on the verification test (above). Every other conflict was
skipped as "already present" (list above); no generated file was hand-merged.

## Casts removed
None to remove: `git diff origin/dev...HEAD -- backend/src apps/portal/src packages | grep -cE "^\+.*(as unknown as|[^a-zA-Z_]as any[^a-zA-Z_])"` printed 0.

## Migrations renamed
None. The picks bring no migration (the only new migration against dev, 20261129101000_native_session_custody_on_user_delete.sql, is batch 39's).

## Operation catalogue
`node scripts/generate-operation-catalogue.mjs` rewrote nothing (git status clean): the picks add no backend route.

## Wire-shape changes (nothing regenerated here)
- backend/openapi.json: none from the picks.
- Mobile Dart SDK (client projection, already regenerated inside the picked commits): adds the native session bind and
  logout operations and models (NativeBindDto, NativeBindResponseDto, NativeCaptureLeaseDto, NativeLogoutDto,
  NativeRevocationDto, NativeRevocationResponseDto, and the two controller 200 envelopes); numeric enums serialise as numbers.
- Client request shape: native bind sends protocolVersion as the JSON number 1; chat send carries attachmentFileId, never attachmentUrl.

## Environment note
`apps/flutter/lib/**/*.g.dart` is gitignored and was absent in this clone, so a first `flutter analyze` printed
1433 issues (undefined Drift members). `dart run build_runner build --delete-conflicting-outputs` produced them
(untracked, ignored); analyze and tests below ran after it.

## Checks (last lines)
See the final report of the job; each is quoted there from this session's command log.
Known, not caused by this branch: `node scripts/check-ratchet-maintenance-policy.mjs` exits 1 listing
unregistered maintenance paths (scripts/semgrep-baseline.py, scripts/mpesa-mutation-proof.py, scripts/masterpiece/loop.py ...);
no picked commit touches them.
