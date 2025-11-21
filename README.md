# BrightPath / SchoolHub Africa

A comprehensive school management system built for African schools with multi-tenancy, offline support, and local payment integrations.

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Run tests
npm run test
```

## 📋 Features

- **Multi-Tenant Architecture** - Complete tenant isolation with RLS policies
- **Role-Based Access Control** - 11 roles with granular permissions
- **Plan-Based Entitlements** - Subscription-based feature gating
- **Offline-First Operations** - PWA with service worker and IndexedDB
- **Local Payment Integration** - M-Pesa, Airtel Money, MTN Mobile Money, Stripe
- **Communication Channels** - SMS (Africa's Talking), WhatsApp, Email
- **Mobile-First Design** - Responsive UI with touch optimizations
- **Comprehensive Audit Logging** - Security and action tracking

## 🏗️ Architecture

Built with:
- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS + shadcn/ui
- **Backend**: Supabase (PostgreSQL + Edge Functions)
- **State Management**: TanStack Query (React Query)
- **Routing**: React Router v6
- **PWA**: Service Worker + Manifest

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for detailed architecture documentation.

## 📚 Documentation

All documentation is organized in the [`docs/`](docs/) directory:

- **[Documentation Index](docs/README.md)** - Complete documentation guide
- **[Architecture](docs/ARCHITECTURE.md)** - System architecture and design
- **[Database Schema](docs/DATABASE_SCHEMA.md)** - Complete database reference
- **[Project Status](docs/PROJECT_STATUS.md)** - Current status and completion report
- **[Deployment](docs/operations/DEPLOYMENT_CHECKLIST.md)** - Production deployment guide

## 🔧 Configuration

### Environment Variables

Copy `env.example.txt` to `.env` and configure:

- Supabase credentials
- Payment provider keys (M-Pesa, Airtel, MTN, Stripe)
- SMS/WhatsApp API credentials
- Sentry (optional, for error monitoring)

### Database Setup

The database is managed through Supabase migrations. See [docs/MIGRATIONS.md](docs/MIGRATIONS.md) for details.

## 🧪 Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Linting
npm run lint
```

See [COMPREHENSIVE_TEST_REPORT.md](COMPREHENSIVE_TEST_REPORT.md) for detailed test results and findings.

## 📦 Project Structure

```
src/
├── components/     # React components
├── pages/          # Page components
├── hooks/          # Custom React hooks
├── lib/            # Utility functions
├── contexts/        # React contexts
├── routes/         # Route definitions
└── types/          # TypeScript types

supabase/
├── migrations/     # Database migrations
└── functions/      # Edge functions

docs/               # Documentation
```

## 🚢 Deployment

See [docs/operations/DEPLOYMENT_CHECKLIST.md](docs/operations/DEPLOYMENT_CHECKLIST.md) for deployment instructions.

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

## 📄 License

[Add your license here]

## 🆘 Support

For issues and questions, please open an issue on GitHub.
