# BrightPath / SchoolHub Africa

A comprehensive, production-ready school management system built for African schools with multi-tenancy, offline support, and local payment integrations.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.3-blue.svg)](https://react.dev/)
[![Tests](https://img.shields.io/badge/Tests-884%20passing-brightgreen.svg)](#testing)

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Configure environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase credentials

# Start development server
npm run dev

# Run tests
npm run test
```

The application will be available at `http://localhost:8080`

## ✨ Features

- ✅ **Multi-Tenant Architecture** - Row-Level Security (RLS) based isolation
- ✅ **Offline-First PWA** - Works offline with service workers and IndexedDB
- ✅ **Role-Based Access Control** - Comprehensive RBAC with capability-based permissions
- ✅ **Payment Integrations** - M-Pesa, Airtel Money, MTN Mobile Money, Stripe
- ✅ **Communication** - SMS, Email, WhatsApp integrations
- ✅ **Student & Staff Management** - Complete lifecycle management
- ✅ **Attendance & Grades** - Real-time tracking and reporting
- ✅ **Fee Management** - Invoice generation, payment tracking, receipts
- ✅ **Analytics & Reporting** - Comprehensive dashboards and insights
- ✅ **Accessibility** - WCAG 2.2 AA compliant
- ✅ **Internationalization** - Multi-language support (English, French, Swahili)

## 🛠️ Tech Stack

### Frontend

- **React 18** with TypeScript
- **Vite** for build tooling
- **Tailwind CSS** + **shadcn/ui** for styling
- **React Query** for server state management
- **React Router** for routing
- **PWA** with service workers

### Backend

- **Supabase** (PostgreSQL, PostgREST, Edge Functions)
- **Row-Level Security (RLS)** for multi-tenancy
- **JWT Authentication**
- **Realtime Subscriptions**

### Testing

- **Vitest** for unit/integration tests (835 tests)
- **Playwright** for E2E tests (131 tests)
- **jest-axe** for accessibility testing (70 tests)

## 📚 Documentation

### Standard Documentation (Root Level)

- **[INSTALL.md](INSTALL.md)** - Installation and setup guide
- **[CONFIG.md](CONFIG.md)** - Configuration guide
- **[ARCHITECTURE.md](ARCHITECTURE.md)** - System architecture overview
- **[API.md](API.md)** - API reference
- **[CONTRIBUTING.md](CONTRIBUTING.md)** - Contribution guidelines
- **[STYLEGUIDE.md](STYLEGUIDE.md)** - Code style guide
- **[SECURITY.md](SECURITY.md)** - Security policy
- **[CHANGELOG.md](CHANGELOG.md)** - Version history
- **[ROADMAP.md](ROADMAP.md)** - Product roadmap
- **[FAQ.md](FAQ.md)** - Frequently asked questions
- **[TODO.md](TODO.md)** - Current tasks
- **[RELEASE_NOTES.md](RELEASE_NOTES.md)** - Release notes

### Technical Documentation

Detailed technical documentation is available in [`docs/technical/`](docs/technical/):

- Architecture details, database schema, deployment guides
- Testing guides, security model, design system
- See [docs/README.md](docs/README.md) for complete index

### Implementation Audit

- **[IMPLEMENTATION-AUDIT-LOG.md](docs/IMPLEMENTATION-AUDIT-LOG.md)** - Comprehensive audit of codebase against Product & UX Specification, tracking implementation status for multi-tenancy, RBAC, onboarding, role dashboards, offline/PWA, payments, and more.

### Development

- **[CONTRIBUTING.md](CONTRIBUTING.md)** - Contribution guidelines
- **[STYLEGUIDE.md](STYLEGUIDE.md)** - Code style guide
- **[API.md](API.md)** - API reference
- **[Testing Guide](docs/technical/TESTING.md)** - Comprehensive testing guide

### Operations

- **[SECURITY.md](SECURITY.md)** - Security policy and reporting
- **[Deployment Guide](docs/technical/DEPLOYMENT.md)** - Deployment guide
- **[CHANGELOG.md](CHANGELOG.md)** - Project changelog
- **[RELEASE_NOTES.md](RELEASE_NOTES.md)** - Release notes

### Planning

- **[ROADMAP.md](ROADMAP.md)** - Product roadmap
- **[FAQ.md](FAQ.md)** - Frequently asked questions
- **[TODO.md](TODO.md)** - Current tasks and improvements

## 🧪 Testing

```bash
# Run all unit tests
npm run test

# Run E2E tests
npm run test:e2e

# Run accessibility tests
npm run test:a11y

# Run linting
npm run lint

# Type checking
npm run typecheck
```

**Current Test Status:**

- ✅ **Unit Tests:** 835 passing (78 files)
- ✅ **E2E Tests:** 131 passing (16 files)
- ✅ **Accessibility Tests:** 70 passing (6 files)
- ✅ **Lint:** 0 errors, 0 warnings

## 📦 Project Structure

```
BrightPath/
├── src/
│   ├── components/     # React components
│   ├── pages/          # Page components
│   ├── hooks/          # Custom React hooks
│   ├── lib/            # Utility libraries
│   ├── routes/         # Route definitions
│   ├── contexts/       # React contexts
│   ├── types/          # TypeScript types
│   └── tests/          # Test files
├── e2e/                # E2E tests (Playwright)
├── docs/                # Documentation
├── scripts/             # Build and utility scripts
└── supabase/            # Supabase configuration
```

## 🔒 Security

BrightPath implements defense-in-depth security:

- **Row-Level Security (RLS)** - Database-level tenant isolation
- **Role-Based Access Control (RBAC)** - Application-level permissions
- **JWT Authentication** - Secure token-based auth
- **Audit Logging** - Complete audit trail
- **HTTPS Only** - All traffic encrypted
- **Security Headers** - CSP, HSTS, X-Frame-Options

See [SECURITY.md](SECURITY.md) for security policy and vulnerability reporting.

## 🤝 Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

Please read our [Code of Conduct](CODE_OF_CONDUCT.md) before contributing.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🗺️ Roadmap

See [ROADMAP.md](ROADMAP.md) for planned features and improvements.

## ❓ Support

- **Documentation:** See root-level docs or [docs/technical/](docs/technical/) for detailed guides
- **FAQ:** See [FAQ.md](FAQ.md)
- **Issues:** Open an issue on GitHub
- **Security:** See [SECURITY.md](SECURITY.md)

## 🎯 Status

**Production Ready** ✅

- Version: 1.0.0
- All tests passing
- Security audit complete
- Documentation comprehensive
- Accessibility compliant

---

**Built with ❤️ for African schools**
