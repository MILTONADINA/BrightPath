# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Comprehensive privacy policy with GDPR compliance
- Dynamic CORS with origin validation for Edge Functions
- Environment-gated test fallbacks (VITE_SANDBOX)
- Complete documentation structure

### Changed
- Debug logging wrapped in DEV environment check
- Profile validation before state setting (TypeScript safety)

### Security
- Restricted CORS origins in all Edge Functions
- Test UUID fallbacks now gated by VITE_SANDBOX environment variable

---

## [1.0.0] - 2025-12-29

### Added

#### Core Platform
- Multi-tenant architecture with complete tenant isolation
- 12+ user roles with hierarchical RBAC
- School groups support (multi-school organizations)

#### Academic Management
- Student enrollment and profile management
- Staff management with role assignments
- Class and section organization
- Subject and curriculum management
- Assessment creation and grading
- Transcript generation
- Attendance tracking

#### Financial Management
- Invoice generation and management
- Payment processing (M-Pesa, Stripe)
- Payment plans and installments
- Receipt generation
- Financial reporting

#### Communication
- In-app messaging system
- SMS notifications
- WhatsApp integration
- Email notifications
- Broadcast messaging

#### Security
- Two-factor authentication (TOTP)
- Rate limiting on authentication
- Row-Level Security (RLS) for all tables
- Audit logging for sensitive actions
- CSRF protection

#### User Experience
- Mobile-first responsive design
- PWA support with offline capabilities
- Dark/light theme
- Accessibility compliance (WCAG 2.1)

### Technical
- React 18 with TypeScript
- Vite build system
- Supabase backend
- 98 unit test files
- Playwright E2E test suite
- Sentry error monitoring

---

## [0.9.0] - 2025-12-01

### Added
- Initial beta release
- Core multi-tenancy framework
- Basic student and staff management
- Authentication system

### Known Issues
- Some Edge Functions had open CORS (fixed in 1.0.0)
- Debug logging in production code (fixed in 1.0.0)

---

[Unreleased]: https://github.com/MILTONADINA/BrightPath/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/MILTONADINA/BrightPath/releases/tag/v1.0.0
[0.9.0]: https://github.com/MILTONADINA/BrightPath/releases/tag/v0.9.0
