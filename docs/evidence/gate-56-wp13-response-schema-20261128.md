# Gate [56] WP-13: response schemas of the platform, sync and clinical modules (2026-11-28)

Work package WP-13 of `gate-56-response-schema-plan-20261127.md`: the
`cohort-profiles`, `tenancy-lifecycle`, `sync`, `integrations`, `queues`,
`files`, `export`, `offline`, `workflow-contract` and six `clinical-*` modules
(46 operations, 28 controller files). Done the way WP-01 was: each fixed route
names a response DTO built from the service's own mapper or Prisma `select`,
and one `*.response-shape.spec.ts` per controller drives the real service on a
fixture and asserts, through `common/testing/response-shape.spec-helper.ts`,
that the returned object has exactly the property set the published DTO
declares. No status code, body, guard or input DTO changed.

Scope: local package completion only. It is not graph admission or release
evidence, and gate [56] still fails (other packages remain).

## Result

| Measure | Before WP-13 (dev tip `7e4bfbe2d3`) | After WP-13 |
|---|---|---|
| Gate [56] growth (`check-openapi-response-schemas.mjs`) | 483 | 446 |
| Changed 2xx responses in a JSON diff of the two exports | | 37 |
| Other changed operation parts | | 0 |
| New component schemas | | 46 |
| Changed or removed existing component schemas | | 0 |

37 operations fixed, 9 left alone.

## Left alone (status or body problem, follow-up package)

| Route | Why |
|---|---|
| `GET /api/v1/files/{id}/content` | Binary stream through `@Res()`; needs a binary schema under the produced media type. |
| `GET /api/v1/issued-documents/{id}/content` | Same. |
| `POST /api/v1/exchange/imports` | Service is `Promise<never>`: the documented 201 is unreachable. |
| `POST /api/v1/integrations/webhooks/{id}/verify` | Candidate 201 on a transition. |
| `POST /api/v1/integrations/webhooks/{id}/deliveries/replay` | Candidate 201 on a transition. |
| `POST /api/v1/platform/commercial-offers/{offerId}/approve` | Candidate 201 on a transition. |
| `POST /api/v1/platform/tenants/{tenantId}/restrictions/{restrictionId}/lift` | Candidate 201 on a transition. |
| `POST /api/v1/control/manifests/{id}/transitions` | A transition answering 201 (it appends a `manifest_transitions` row; owner decides). |
| `POST /api/v1/sync/intents` | The replay answers `{ success: true }`, a different body from the first write (`{ success, id, server_updated_at, created }`). |

## Findings

- `WebhookDeliveryHistoryRowDto` (queues) types `latency_ms` as `number | null`
  with no explicit `type`, so Swagger would emit it as an object. The shape
  spec caught it; the history page uses a new `WebhookDeliveryHistoryRowView`
  with `type: 'integer'` instead. The old class is not emitted and was not
  changed.
- `integrations-webhooks.controller.ts` already failed eslint/prettier at the
  dev tip (20 errors). Formatting it pushed it to 201 lines, over the
  150-line controller cap, so its Swagger decorators (except the left-alone
  verify route) moved unchanged, in their original application order, to
  `integrations-webhooks-docs.helper.ts`. The export shows no change to the
  create and rotate operations.
- The backend vacuous-test ratchet reports 28 against a baseline of 27. The
  extra entry is `tertiary/tertiary-invitation.controller.response-shape.spec.ts:58`
  (guarded-only), from the WP-01 exemplar commit, outside WP-13; no WP-13
  spec is listed.
