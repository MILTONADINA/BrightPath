# UX journey checks (feature 41)

`npx tsx scripts/ux-journeys/check-journey-packages.ts` checks every journey package in `docs/ux/journey-packages/` and every profile criterion matrix in `docs/ux/profile-matrices/` against the backend policies (FR-001..FR-003; BP-UX-JOURNEY-PACKAGE-001, BP-PROFILE-AC-MATRIX-001). It exits non-zero and names each missing, stale or blanket-N/A cell and each self-approved, wireframe-only or incomplete package; it is not a registered gate (no gate without a clause).

- Flags: `--root <repo>`, `--packages <dir>`, `--matrices <dir>`, repeatable `--require-journey <id>` and `--require-profile <id>` (for example `--require-profile FIRST_SCHOOL_PORTAL_V1`).
- Row tests: `npx tsx --test scripts/ux-journeys/*.test.ts` (node:test; not wired into any suite yet).
- Record formats: see `docs/ux/journey-packages/README.md` and `docs/ux/profile-matrices/README.md`.
