# Repository Structure Guide

This document explains the professional organization of the BrightPath repository.

## Root Level Files

### Standard Open-Source Documentation (GitHub/GitLab Recognized)
These files are recognized by GitHub/GitLab and appear in special sections:

- **README.md** - Project overview, quick start, features
- **LICENSE** - License file (MIT)
- **CONTRIBUTING.md** - How to contribute
- **CODE_OF_CONDUCT.md** - Community standards
- **CHANGELOG.md** - Version history
- **SECURITY.md** - Security policy and vulnerability reporting

### Project-Specific Documentation (Common Practice)
These are common in open-source projects:

- **INSTALL.md** - Installation and setup guide
- **CONFIG.md** - Configuration guide
- **ARCHITECTURE.md** - High-level system architecture
- **API.md** - API reference documentation
- **STYLEGUIDE.md** - Code style and conventions
- **ROADMAP.md** - Product roadmap
- **FAQ.md** - Frequently asked questions
- **TODO.md** - Current tasks and improvements
- **RELEASE_NOTES.md** - Release notes

## Documentation Directory (`docs/`)

### Structure
```
docs/
├── README.md          # Documentation index
├── technical/         # Detailed technical documentation
└── archive/           # Historical/archived documentation
```

### What Goes Where

#### Root Level (`/`)
- **User-facing documentation** - What users/contributors need to know
- **Quick reference** - Installation, configuration, API overview
- **Project management** - Roadmap, TODO, changelog
- **Community** - Contributing, code of conduct

#### `docs/technical/`
- **Detailed architecture** - System design, frontend/backend details
- **Implementation guides** - Local setup, deployment, testing
- **Feature documentation** - Multi-tenancy, offline PWA, payments
- **Developer resources** - Onboarding, test users, verification

#### `docs/archive/`
- **Historical reports** - Migration status, implementation summaries
- **Temporary documentation** - Fix documentation, progress reports
- **JSON reports** - Historical audit and analysis reports

## Principles

### Root Level Should Have:
✅ Standard open-source files (README, LICENSE, CONTRIBUTING, etc.)  
✅ High-level overviews (Architecture overview, API overview)  
✅ User/contributor-facing guides (Install, Config, FAQ)  
✅ Project management (Roadmap, TODO, Changelog)

### Root Level Should NOT Have:
❌ Detailed implementation guides  
❌ Internal development documentation  
❌ Historical/status reports  
❌ Test-specific documentation  
❌ Deployment-specific guides (unless deployment-focused project)

### `docs/technical/` Should Have:
✅ Detailed architecture documentation  
✅ Implementation guides  
✅ Testing documentation  
✅ Deployment guides  
✅ Feature-specific documentation

## File Organization Rules

1. **One Source of Truth** - Each topic has one primary location
2. **Clear Hierarchy** - Root = overview, docs/technical = details
3. **Easy Discovery** - Important info at root, details in docs/
4. **Professional Structure** - Follows open-source best practices
5. **Maintainable** - Easy to find and update documentation

## Reference Updates

When moving files:
1. Update all references in root-level docs
2. Update cross-references in technical docs
3. Update README.md documentation section
4. Verify all links work

## Examples

### Good Root Level Structure
```
BrightPath/
├── README.md          ✅ Overview
├── INSTALL.md         ✅ Quick install guide
├── ARCHITECTURE.md    ✅ High-level architecture
├── API.md             ✅ API overview
└── docs/
    └── technical/
        ├── DATABASE-SCHEMA.md    ✅ Detailed schema
        ├── DEPLOYMENT.md         ✅ Detailed deployment
        └── TESTING.md            ✅ Detailed testing
```

### Bad Root Level Structure
```
BrightPath/
├── README.md
├── DATABASE-SCHEMA.md          ❌ Too detailed for root
├── DEPLOYMENT-GUIDE.md         ❌ Should be in docs/technical/
├── MIGRATION-STATUS.md         ❌ Historical, should be archived
└── TEST-USERS.md               ❌ Internal, should be in docs/technical/
```

---

**Last Updated:** 2025-01-XX

