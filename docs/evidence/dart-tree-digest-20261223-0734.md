# Reviewed Dart tree digest re-pinned on dev (2026-12-23)

Requirement: FR-011 (surface contracts): a generated projection tree may change only with a reviewed baseline digest.
Pin: `projectionTreeDigests.dart` in `backend/src/common/surface-repo-conformance.baseline.json`.
Ledger row: BM-022 (dev red on this test until this pin lands).

| | value |
|---|---|
| reviewed before | sha256:5e5f0a71ea07dc6309c34624c1621d586bf412fd4a628fde7aa6331ed835f713 |
| observed and reviewed now | sha256:debc70e2e4a1421076845760a994be052a19a042ca62c7b372fd222c705a4fe8 |

Base: origin/dev 897a851405 (train #965 landed).

## Fresh generation

- `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check`: exit 0. It generates the full SDK from
  `backend/openapi.json` (OpenAPI Generator 7.20.0), runs `build_runner` and `dart analyze`, and compares the
  committed tree with the result: no difference and no analyzer error.
- `bash scripts/mobile-dart-sdk.sh --check`: `PASS: mobile Dart SDK matches backend/openapi.json`.

A `dart analyze` of the committed full SDK without `build_runner` reports errors for new models: its `.g.dart`
parts are not tracked (`.gitignore`). After generation there is none.

## Why the tree changed

Source files under `packages/dart-sdk/lib` changed since the last pin (commit 0d49898a84). No file was edited
by hand, which the fresh comparison above shows. Mobile sources are excluded from this digest.

| landed pull request | change | file under packages/dart-sdk/lib | OpenAPI change behind it |
|---|---|---|---|
| #925 | changed | `src/model/asset_stock_reconciliation_result_dto.dart` | AssetStockReconciliationResultDto (batch 85 regeneration, after the pin) |
| #942 | added | `src/model/committed_actor_dto.dart` | CommittedActorDto |
| #942 | changed | `src/model/committed_session_view_dto.dart` | `committed_by` on the committed session view |
| #959 | changed | `src/model/payroll_member_dto.dart` | PayrollMemberDto (runs without a stored payee account) |
| #962 | added | `src/api/access_named_approvers_api.dart` | the three named-approver routes |
| #962 | added | `src/model/approver_nomination_dto.dart` | ApproverNominationDto |
| #962 | added | `src/model/approver_nomination_page_dto.dart` | ApproverNominationPageDto |
| #962 | added | `src/model/approver_nominations_controller_list200_response.dart` | inline response of the list route |
| #962 | added | `src/model/approver_nominations_controller_name201_response.dart` | inline response of the name route |
| #962 | added | `src/model/name_approver_dto.dart` | NameApproverDto |
| #962 | added | `src/model/withdraw_approver_dto.dart` | WithdrawApproverDto |
| #942, #962 | changed | `brightpath_api.dart`, `src/serializers.dart`, `src/api.dart` | exports, serializers and the API accessor for the above |

## Test

`backend/src/common/surface-repo-conformance.repo-contract.test.ts` (jest repo-contract config).
Before: `dart: reviewed sha256:5e5f0a71... observed sha256:debc70e2...`.
