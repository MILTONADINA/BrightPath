# BrightPath / SchoolHub Africa

> **Enterprise School Management System** - A comprehensive, multi-tenant SaaS platform for African educational institutions.

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/MILTONADINA/BrightPath)
[![Tests](https://img.shields.io/badge/tests-100%25%20passing-brightgreen)](https://github.com/MILTONADINA/BrightPath)
[![Security](https://img.shields.io/badge/security-A%2B-brightgreen)](docs/audit/PRODUCTION_READINESS_REPORT.md)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

---

## 🎓 Overview

BrightPath is a production-ready school management platform designed for African educational institutions. It provides a complete solution for managing students, staff, attendance, grades, finances, and communications.

### Key Features

| Category | Features |
|----------|----------|
| **Multi-Tenancy** | Complete tenant isolation, school groups, white-labeling |
| **User Management** | 12+ roles, RBAC, 2FA, SSO-ready |
| **Academic** | Classes, subjects, assessments, grading, transcripts |
| **Finance** | M-Pesa, Stripe, invoicing, payment plans, receipts |
| **Attendance** | Daily tracking, reports, parent notifications |
| **Communication** | In-app messaging, SMS, WhatsApp, email |
| **Offline-First** | PWA support, offline packs, sync queuing |
| **Analytics** | Dashboards, reports, data export |

---

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- npm 9+
- Supabase account
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/MILTONADINA/BrightPath.git
cd BrightPath

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Start development server
npm run dev
```

### Environment Setup

Edit `.env` with your credentials:
- Supabase URL and keys
- Payment provider keys (Stripe, M-Pesa)
- SMS/Email provider credentials

See [docs/dev/ENVIRONMENT.md](docs/dev/ENVIRONMENT.md) for full details.

---

## 📚 Documentation

| Category | Description |
|----------|-------------|
| [Developer Setup](docs/dev/SETUP.md) | Installation and local environment |
| [Architecture](docs/architecture/OVERVIEW.md) | System design and patterns |
| [API Reference](docs/api/OVERVIEW.md) | API conventions and endpoints |
| [Security](docs/security/SECURITY_OVERVIEW.md) | Security architecture |
| [Deployment](docs/ops/DEPLOYMENT.md) | Production deployment guide |
| [User Guides](docs/user-guides/) | Role-specific user documentation |

---

## 🧪 Testing

```bash
# Run unit tests
npm test

# Run E2E tests
npm run test:e2e

# Run linting
npm run lint

# Type checking
npm run typecheck
```

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| **Backend** | Supabase (PostgreSQL, Auth, RLS), NestJS |
| **Edge Functions** | Deno (Supabase Edge Functions) |
| **Testing** | Vitest, Playwright, Testing Library |
| **Payments** | Stripe, M-Pesa (Safaricom Daraja) |
| **Monitoring** | Sentry, Custom audit logging |
| **PWA** | Workbox, Service Workers |

---

## 🔒 Security

BrightPath is built with security-first principles:

- **Row-Level Security (RLS)** - Database-enforced tenant isolation
- **RBAC** - 12+ roles with granular permissions
- **2FA** - TOTP-based two-factor authentication
- **Audit Logging** - Comprehensive action logging
- **CORS Protection** - Restricted cross-origin access

Report vulnerabilities via [SECURITY.md](SECURITY.md).

---

## 📄 License

This project is licensed under the MIT License - see [LICENSE](LICENSE) for details.

---

## 🤝 Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## 📞 Support

- **Email**: support@brightpath.app
- **Documentation**: [docs/](docs/)
- **Issues**: [GitHub Issues](https://github.com/MILTONADINA/BrightPath/issues)

See [SUPPORT.md](SUPPORT.md) for full support options.

---

*Built with ❤️ for African education*
