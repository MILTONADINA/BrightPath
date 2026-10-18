# Historical branch-protection verifier fixture provenance

- Source commit: `26181cb2d1b29b6a61e0d26300845ad18afe3786` (`472c6be50^`, the parent of `472c6be5074026fbe060ad894e24f4d611fd33c7`).
- Source path: `.github/workflows/branch-protection-check.yml`.
- Fixture: `scripts/fixtures/branch-protection-check.pre-472c6be50.yml`.
- SHA-256 (exact bytes): `ca065b0bbcc7a18dad7afc4df20b89e8a5e49bb77d4a965edb04a2f3c7a93a75`.

Captured without modification using:

```sh
git show 472c6be50^:.github/workflows/branch-protection-check.yml > scripts/fixtures/branch-protection-check.pre-472c6be50.yml
```

The recurrence test checks the pinned SHA-256 before parsing this fixture,
then proves that the historical verifier rejects an omitted
`dismissal_restriction` field accepted by the current verifier. Keeping the
historical source here removes the test dependency on Git history in
shallow CI checkouts.
