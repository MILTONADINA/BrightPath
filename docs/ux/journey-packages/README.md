# Journey packages (feature 41 FR-001, FR-002)

Each critical journey's package is one JSON file in this directory, listed in `index.json` (`{"schema": "brightpath.ux.journey-package-index.v1", "packages": ["<file>.json", ...]}`). A JSON file that is not indexed is reported as `unindexed_record`. `scripts/ux-journeys/check-journey-packages.ts` checks every indexed package.

Schema note: a package file has the `JourneyPackage` shape from `backend/src/common/ux-journeys/journey-package.policy.ts`:

- `journeyId`, `authorId` (required strings)
- `actorContext`: `actor`, `profileId`, `evidenceIds[]`
- `wireflowRef`
- `wireframes[]`: `stateId`, `family` (`normal` | `adverse` | `offline` | `provider` | `recovery`), `evidence` (`id`, `kind`). States `degraded`, `error` and `indeterminate` must each appear as a `stateId`. Evidence of kind `generated_wireframe` or `prototype` never counts.
- `criteria[]`: `id`, `kind` (`success` | `recovery`), `metric`, `target` (both needed to be measurable)
- `accessibilityReviewRef`, `localisationReviewRef`, `productionSupportEvidenceRef`
- `applicableOwnerRoles[]` and `approvals[]` (`role`, `approverId`). `product_owner` is always required. An approval by the author or by `ux`/`engineering` is reported as `self_approved` and does not count.

A package that fails the check does not authorize UI implementation; the dependent UI task stays blocked.
