# Release Process

## Versioning

We follow [Semantic Versioning](https://semver.org/):

- **MAJOR** (1.0.0): Breaking changes
- **MINOR** (0.1.0): New features, backward compatible
- **PATCH** (0.0.1): Bug fixes

---

## Release Workflow

### 1. Feature Development

```bash
# Create feature branch
git checkout -b feature/new-feature

# Develop and test
npm run lint && npm test

# Create PR to develop
```

### 2. Release Preparation

```bash
# Update to develop
git checkout develop
git pull

# Create release branch
git checkout -b release/1.x.x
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
# Push to staging
git push origin release/1.x.x
# Triggers staging deploy
```

### 5. QA Verification

- [ ] Critical flows tested
- [ ] Regression testing
- [ ] Performance check

### 6. Production Release

```bash
# Merge to main
git checkout main
git merge release/1.x.x

# Tag release
git tag v1.x.x
git push origin main --tags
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
git checkout main
git checkout -b hotfix/critical-fix

# Fix and test
npm test

# Merge to main AND develop
git checkout main
git merge hotfix/critical-fix
git checkout develop
git merge hotfix/critical-fix
```

---

## Release Schedule

| Type | Frequency | Day |
|------|-----------|-----|
| Feature release | Bi-weekly | Tuesday |
| Hotfix | As needed | Any |
| Major version | Quarterly | Planned |
