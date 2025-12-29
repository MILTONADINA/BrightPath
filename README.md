# BrightPath - School Management System

<div align="center">

![BrightPath Logo](./public/logo.png)

**Modern, Offline-First School Management System for Africa**

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-blue)](https://reactjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Latest-green)](https://supabase.com/)

</div>

---

## 🌟 Overview

BrightPath is a comprehensive, production-ready school management system designed specifically for African educational institutions. Built with modern web technologies and optimized for low-bandwidth environments, it provides complete management capabilities for primary schools, secondary schools, universities, and TVET institutions.

### Key Features

- 📚 **Complete Academic Management** - Students, staff, classes, subjects, grading
- 💰 **African Payment Integration** - M-Pesa, Airtel Money, MTN Mobile Money
- 📡 **Offline-First Architecture** - Background sync, IndexedDB storage
- 🌍 **Multi-Language Support** - English, French, Swahili, Arabic, Hausa, Yoruba, Amharic
- 🎓 **Multi-Level Education** - K-12, University, TVET, Competency-based assessment
- 📊 **Comprehensive Reports** - PDF report cards, transcripts, invoices, timetables
- 🔐 **Enterprise Security** - RLS policies, RBAC, data encryption
- 📱 **SMS Integration** - Africa's Talking for parent communication
- 🏢 **Multi-Tenancy** - Isolated data for each school/organization
- 📈 **Real-time Analytics** - Dashboards, charts, performance tracking

---

## 🚀 Quick Start

### Prerequisites

- Node.js 20+ and npm
- Supabase account ([sign up free](https://supabase.com))
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/brightpath.git
cd brightpath

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase credentials

# Run database migrations
npx supabase db push

# Start development server
npm run dev
```

Visit `http://localhost:5173` to see the application.

---

## 📋 Technology Stack

### Frontend

- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool & dev server
- **TanStack Query** - Server state management
- **Radix UI** - Accessible components
- **Tailwind CSS** - Styling
- **React Hook Form + Zod** - Forms & validation

### Backend

- **Supabase** - Authentication, database, storage
- **PostgreSQL** - Relational database with RLS
- **Edge Functions** - Serverless functions

### Payment Gateways

- **M-Pesa** - Safaricom/Vodacom (Kenya, Tanzania)
- **Airtel Money** - Multi-country
- **MTN Mobile Money** - Nigeria, Ghana
- **Stripe** - International cards

### Infrastructure

- **Docker** - Containerization
- **Nginx** - Web server
- **Redis** - Caching & sessions
- **Grafana** - Monitoring
- **Sentry** - Error tracking

---

## 🏗️ Project Structure

```
brightpath/
├── src/
│   ├── components/      # React components
│   ├── pages/           # Route pages
│   ├── lib/             # Utilities & services
│   │   ├── payments/    # Payment integrations
│   │   ├── pdf/         # PDF generation
│   │   ├── sms/         # SMS service
│   │   └── offline/     # Offline-first utilities
│   ├── hooks/           # Custom React hooks
│   ├── tests/           # Unit & integration tests
│   └── integrations/    # Third-party integrations
├── supabase/
│   ├── migrations/      # Database migrations
│   └── functions/       # Edge functions
├── e2e/                 # Playwright E2E tests
├── docs/                # Documentation
│   ├── runbooks/        # Operational runbooks
│   └── admin-guide.md   # Administrator guide
├── monitoring/          # Monitoring configs
└── scripts/             # Utility scripts
```

---

## 🔧 Configuration

### Environment Variables

Create `.env.local` with the following:

```bash
# Supabase
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key

# Payment Gateways
VITE_MPESA_CONSUMER_KEY=your-key
VITE_MPESA_CONSUMER_SECRET=your-secret
VITE_AIRTEL_CLIENT_ID=your-client-id
VITE_MTN_SUBSCRIPT ION_KEY=your-key

# SMS (Africa's Talking)
VITE_AFRICAS_TALKING_API_KEY=your-api-key
VITE_AFRICAS_TALKING_USERNAME=your-username

# Monitoring
VITE_SENTRY_DSN=your-sentry-dsn

# Features
VITE_ENABLE_OFFLINE_MODE=true
VITE_ENABLE_ANALYTICS=true
```

See [`.env.example`](./.env.example) for complete list.

---

## 📱 Mobile Money Setup

### M-Pesa (Kenya/Tanzania)

1. Register at [Safaricom Daraja](https://developer.safaricom.co.ke/)
2. Create app and get consumer key/secret
3. Configure callback URL: `https://yourdomain.com/api/mpesa/callback`
4. Add credentials to `.env.local`

### Airtel Money

1. Contact Airtel Business team
2. Get API credentials
3. Configure callback URL
4. Test in sandbox environment

See [Payment Integration Guide](./docs/payment-integration.md) for details.

---

## 🧪 Testing

```bash
# Run unit tests
npm run test

# Run E2E tests
npm run test:e2e

# Run accessibility tests
npm run test:a11y

# Generate coverage report
npm run test:coverage

# Run load tests (K6)
cd tests/load
./run-load-tests.sh
```

---

## 🚀 Deployment

### Docker (Recommended)

```bash
# Build production image
docker build -t brightpath:latest .

# Run with Docker Compose
docker-compose -f docker-compose.production.yml up -d

# View logs
docker-compose logs -f app
```

### Vercel (Alternative)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

See [Deployment Guide](./docs/deployment.md) for detailed instructions.

---

## 📊 Monitoring & Operations

### Health Checks

- Application: `https://yourdomain.com/api/health`
- Database: `https://yourdomain.com/api/health/db`

### Monitoring Dashboards

- Grafana: `http://localhost:3001` (default: admin/admin)
- Prometheus: `http://localhost:9090`
- Sentry: [sentry.io](https://sentry.io)

### Incident Response

See operational runbooks in [`docs/runbooks/`](./docs/runbooks/):

- [Database Performance](./docs/runbooks/database-performance.md)
- [M-Pesa Failures](./docs/runbooks/mpesa-failures.md)
- [Authentication Outage](./docs/runbooks/auth-outage.md)
- [Security Breach](./docs/runbooks/security-breach.md)
- [Deployment Rollback](./docs/runbooks/deployment-rollback.md)

---

## 📖 Documentation

- [Admin Guide](./docs/admin-guide.md) - System administration (100+ pages)
- [Load Testing Guide](./docs/load-testing-guide.md) - Performance validation
- [Incident Response Plan](./docs/incident-response.md) - Emergency procedures
- [API Documentation](./docs/api.md) - REST API reference

---

## 🔒 Security

- **Authentication**: Supabase Auth with email/password, OAuth
- **Authorization**: Row Level Security (RLS) policies
- **Encryption**: Data encrypted at rest and in transit
- **Compliance**: GDPR, FERPA, Kenya DPA, Nigeria NDPR
- **Security Headers**: CSP, HSTS, X-Frame-Options
- **Rate Limiting**: API and authentication endpoints

Report security issues to: security@brightpath.education

---

## 🤝 Contributing

We welcome contributions! Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

### Development Workflow

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes
4. Run tests: `npm test`
5. Commit: `git commit -m 'Add amazing feature'`
6. Push: `git push origin feature/amazing-feature`
7. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License - see [LICENSE](./LICENSE) file.

---

## 🌍 Roadmap

- [ ] Mobile apps (React Native)
- [ ] WhatsApp integration for parent communication
- [ ] AI-powered learning recommendations
- [ ] Blockchain-based certificates
- [ ] Multi-region deployment (Nairobi, Lagos, Johannesburg)

---

## 💪 Support

- **Email**: support@brightpath.education
- **Documentation**: [docs.brightpath.education](https://docs.brightpath.education)
- **Community**: [Discord](https://discord.gg/brightpath)
- **Issues**: [GitHub Issues](https://github.com/yourusername/brightpath/issues)

---

## 🙏 Acknowledgments

Built with ❤️ for African education

Special thanks to:

- Supabase team for amazing backend infrastructure
- Open source community for incredible tools
- African educators who inspired this project

---

<div align="center">

**[Website](https://brightpath.education)** • **[Documentation](https://docs.brightpath.education)** • **[Discord](https://discord.gg/brightpath)**

Made with 💚 in Africa

</div>
