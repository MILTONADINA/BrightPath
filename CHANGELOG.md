# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Complete GraphQL API layer with comprehensive schema
- Socket.io real-time messaging and notifications
- BullMQ job queue for background processing
- Redis caching layer for performance
- i18n support for 7 languages (EN, FR, SW, AR, HA, YO, AM)
- PDF generation for report cards, transcripts, invoices, timetables
- SMS integration with Africa's Talking and Twilio
- Data compliance features (GDPR, Kenya DPA, Nigeria NDPR)
- Consent management UI
- Data export and erasure workflows
- Comprehensive RLS policy consolidation
- Full offline-first architecture with IndexedDB and Background Sync

### Changed
- Enhanced error handling with PII-safe logging
- Improved accessibility with Radix UI components
- Optimized database queries with strategic indexes

### Fixed
- RLS policy conflicts resolved
- Signup flow authentication issues
- Data residency compliance gaps

## [1.0.0] - 2025-01-19

### Added
- Initial production-ready release
- Complete student management system
- Multi-tenant architecture with RLS
- RBAC with granular permissions
- M-Pesa, Airtel Money, MTN MoMo payment integrations
- Attendance tracking and reporting
- Grade management with report cards
- Fee management and invoicing
- Communication system (messages, announcements)
- Library management
- Timetable management
- Multiple education level support (Primary, Secondary, Tertiary, TVET)
- Comprehensive admin dashboard
- Parent portal
- Teacher portal
- Student portal

### Security
- Row-Level Security (RLS) implementation
- Role-Based Access Control (RBAC)
- Audit logging
- PII-safe logging
- Input sanitization and validation
- CSRF protection
- Rate limiting
- Secure storage for sensitive data

---

## Version History

- **v1.0.0** (2025-01-19): Initial production release
- **v2.0.0** (TBD): Enhanced features with real-time, GraphQL, and advanced compliance

---

## Migration Guide

### Upgrading from Pre-1.0

1. Run all database migrations sequentially
2. Update environment  variables with new requirements
3. Clear browser cache to load new static assets
4. Review updated RBAC permissions

### Breaking Changes in 2.0

- GraphQL API introduced (REST API still supported)
- i18n configuration required for multi-language support
- Redis required for caching and job queue
- Socket.io server required for real-time features

---

## Support

For questions or issues, see [CONTRIBUTING.md](./CONTRIBUTING.md) or contact support@brightpath.education.
