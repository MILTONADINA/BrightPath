# Release Process

> The canonical NestJS production host is Vercel serverless under
> [`ADR-002`](../architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md). Render is
> retired. This process never authorizes a production action without the
> applicable reviewed artifact, migration, rollback, and owner controls.

## Versioning

We follow [Semantic Versioning](https://semver.org/):

- **MAJOR** (1.0.0): Breaking changes
- **MINOR** (0.1.0): New features, backward compatible
- **PATCH** (0.0.1): Bug fixes

---

## Release Workflow

### 1. Feature Development

```bash
# Start from the protected integration branch
git switch dev
git pull --ff-only origin dev
git switch -c feature/new-feature

# Develop and test
npm run lint && npm test

# Create a PR to dev
```

### 2. Release Preparation

```bash
# Update from dev
git switch dev
git pull --ff-only origin dev

# Create release branch
git switch -c release/1.x.x
```

### 3. Release Checklist

- [ ] All tests passing
- [ ] No lint errors
- [ ] CHANGELOG.md updated
- [ ] Version bumped in package.json
- [ ] Documentation updated
- [ ] Security review complete

### 4. Deploy to Staging

```bash
# Publish the candidate branch, then use Actions → Deploy to Staging →
# Run workflow and select this exact release/* ref. The staging workflow is
# manual and produces an isolated Vercel preview; pushing does not deploy it.
git push origin release/1.x.x
```

### 5. QA Verification

- [ ] Critical flows tested
- [ ] Regression testing
- [ ] Performance check

### 6. Production Release

```bash
# First open a release/* → dev PR so every staging correction returns to the
# integration line. After that PR and its required checks pass, open a
# dev → main PR. Do not merge locally or push either protected branch directly.
# Tag the exact main commit produced by the successful promotion.
git switch main
git pull --ff-only origin main

# Tag release
git tag v1.x.x
git push origin v1.x.x
```

---

## Changelog Entry

Add entry to `CHANGELOG.md`:

```markdown
## [1.x.x] - YYYY-MM-DD

### Added
- New feature description

### Changed
- Changed behavior

### Fixed
- Bug fix description
```

---

## Hotfix Process

For critical production bugs:

```bash
# Branch from main
git switch main
git pull --ff-only origin main
git switch -c hotfix/critical-fix

# Fix and test
npm test

# Open a hotfix/* → main PR. After it merges, open a main → dev reconciliation
# PR so the production correction cannot disappear from the next release.
```

---

## Release Schedule

| Type | Frequency | Day |
|------|-----------|-----|
| Feature release | Bi-weekly | Tuesday |
| Hotfix | As needed | Any |
| Major version | Quarterly | Planned |
