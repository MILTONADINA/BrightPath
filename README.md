# SchoolHub - School Management System

> **A comprehensive, production-ready school management platform built for African schools with offline support, mobile money integration, and multi-language capabilities.**

[![Tech Stack](https://img.shields.io/badge/React-18-blue)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![Lovable Cloud](https://img.shields.io/badge/Backend-Lovable_Cloud-purple)](https://lovable.dev)

---

## 📋 Table of Contents

- [Quick Start](#-quick-start)
- [What is SchoolHub?](#-what-is-schoolhub)
- [Project Structure](#-project-structure)
- [Tech Stack Explained](#-tech-stack-explained)
- [Features](#-features)
- [Development Guide](#-development-guide)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [Documentation](#-documentation)

---

## 🚀 Quick Start

**For beginners**: This will get the project running on your computer in 5 minutes.

### Prerequisites
- [Node.js](https://nodejs.org/) 18+ installed
- A code editor (we recommend [VS Code](https://code.visualstudio.com/))
- Basic knowledge of terminal/command line

### Installation Steps

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd schoolhub
   ```

2. **Install dependencies** (downloads all required packages)
   ```bash
   npm install
   ```

3. **Set up environment variables**
   - The `.env` file is auto-configured by Lovable Cloud
   - No manual setup needed!

4. **Start development server**
   ```bash
   npm run dev
   ```

5. **Open in browser**
   - Navigate to `http://localhost:8080`
   - You should see the SchoolHub login page

**That's it!** 🎉 The app is now running locally.

---

## 🏫 What is SchoolHub?

SchoolHub is an **all-in-one school management system** designed specifically for African schools. It handles:

- **Student Management** - Enrollment, profiles, academic records
- **Grade Management** - Assessments, report cards, grade workflows
- **Fee Management** - Invoicing, payments (including M-Pesa), payment plans
- **Attendance** - Daily tracking, reports, alerts for low attendance
- **Timetable** - Automated scheduling with conflict detection
- **Communication** - SMS, WhatsApp, email notifications to parents
- **Analytics** - Performance dashboards, financial reports
- **Multi-tenant** - Each school gets isolated, secure data

**Built for**: Principals, Teachers, Parents, Students, and Administrators

---

## 📁 Project Structure

Here's what each folder contains:

```
schoolhub/
│
├── 📂 src/                          # FRONTEND CODE (React application)
│   ├── 📂 components/               # Reusable UI components
│   │   ├── academic/               # Academic year, terms, programs
│   │   ├── analytics/              # Charts, dashboards, reports
│   │   ├── attendance/             # Attendance tracking UI
│   │   ├── auth/                   # Login, signup, password reset
│   │   ├── communication/          # Messaging, notifications
│   │   ├── dashboard/              # Dashboard widgets
│   │   ├── fees/                   # Fee management, invoicing
│   │   ├── grades/                 # Grade entry, report cards
│   │   ├── parents/                # Parent portal components
│   │   ├── settings/               # App settings, preferences
│   │   ├── shared/                 # Shared/common components
│   │   ├── students/               # Student management
│   │   ├── teachers/               # Teacher dashboard
│   │   ├── timetable/              # Timetable generation
│   │   └── ui/                     # Base UI components (buttons, cards, etc.)
│   │
│   ├── 📂 pages/                    # Full page components (routes)
│   ├── 📂 hooks/                    # Custom React hooks (reusable logic)
│   ├── 📂 lib/                      # Utility functions, helpers
│   ├── 📂 contexts/                 # React Context providers (global state)
│   ├── 📂 integrations/             # External service integrations
│   │   └── supabase/               # Backend connection setup
│   ├── 📂 tests/                    # Unit & integration tests
│   ├── App.tsx                     # Main app component
│   ├── main.tsx                    # App entry point
│   └── index.css                   # Global styles (design system)
│
├── 📂 supabase/                     # BACKEND CODE (Lovable Cloud / Supabase)
│   ├── 📂 functions/                # Serverless functions (backend logic)
│   │   ├── send-email/             # Email sending
│   │   ├── send-sms/               # SMS notifications
│   │   ├── initiate-mpesa-payment/ # M-Pesa integration
│   │   ├── generate-pdf-report/    # PDF generation
│   │   └── ...                     # Other backend functions
│   │
│   ├── 📂 migrations/               # Database schema & changes
│   ├── config.toml                 # Backend configuration
│   └── seed.sql                    # Sample data for testing
│
├── 📂 e2e/                          # END-TO-END TESTS (Playwright)
│   ├── auth.spec.ts                # Authentication tests
│   ├── dashboard.spec.ts           # Dashboard tests
│   └── navigation.spec.ts          # Navigation tests
│
├── 📂 docs/                         # DOCUMENTATION
│   ├── ARCHITECTURE.md             # Technical architecture guide
│   ├── GETTING_STARTED.md          # Beginner's guide
│   ├── DEPLOYMENT_CHECKLIST.md     # Pre-deployment steps
│   ├── SECURITY_SETUP_GUIDE.md     # Security best practices
│   └── ...                         # Other operational guides
│
├── 📂 public/                       # STATIC ASSETS
│   ├── favicon.ico                 # Website icon
│   ├── manifest.json               # PWA configuration
│   └── robots.txt                  # SEO configuration
│
├── 📄 vite.config.ts                # Build tool configuration
├── 📄 tailwind.config.ts            # Styling configuration
├── 📄 tsconfig.json                 # TypeScript configuration
├── 📄 playwright.config.ts          # E2E test configuration
├── 📄 package.json                  # Project dependencies
└── 📄 README.md                     # This file!
```

### Key Folders Explained

| Folder | Purpose | Who Should Edit? |
|--------|---------|------------------|
| `/src` | All frontend code | Frontend developers |
| `/supabase/functions` | Backend API logic | Backend/fullstack developers |
| `/supabase/migrations` | Database changes | Backend/DB developers |
| `/src/components` | UI building blocks | Frontend developers |
| `/src/pages` | Full page views | Frontend developers |
| `/src/hooks` | Reusable React logic | Frontend developers |
| `/e2e` | Automated tests | QA/Test engineers |
| `/docs` | Project documentation | Anyone! |

---

## 🛠 Tech Stack Explained

### Frontend (What Users See)
- **React 18** - JavaScript library for building user interfaces
- **TypeScript** - Adds type safety to JavaScript (catches bugs early!)
- **Vite** - Super-fast build tool (dev server starts in ~1 second)
- **Tailwind CSS** - Utility-first CSS framework (no writing CSS by hand!)
- **shadcn/ui** - Beautiful, accessible UI components
- **React Router** - Navigation between pages
- **TanStack Query** - Data fetching & caching made easy

### Backend (What Users Don't See)
- **Lovable Cloud** - Managed backend (based on Supabase)
  - **PostgreSQL** - Powerful relational database
  - **Row-Level Security (RLS)** - Each school's data is isolated & secure
  - **Edge Functions** - Serverless backend logic (no server management!)
  - **Real-time subscriptions** - Live updates without page refresh
  - **Authentication** - Secure user login/signup

### Testing
- **Vitest** - Unit & integration tests (fast, modern)
- **Playwright** - End-to-end tests (simulates real user behavior)
- **React Testing Library** - Test React components

### DevOps
- **GitHub** - Version control & collaboration
- **Lovable** - Continuous deployment (changes go live automatically)

---

## ✨ Features

### For Principals & Admins
✅ Multi-tenant architecture (each school isolated)  
✅ Role-based access control (Principal, Teacher, Parent, Student)  
✅ Analytics dashboards (financial, academic, attendance)  
✅ Audit logging (track all system changes)  
✅ Backup & restore capabilities  

### For Teachers
✅ Grade entry & report card generation  
✅ Attendance marking (with heatmaps)  
✅ Class timetables with conflict detection  
✅ Student performance tracking  
✅ Communication with parents (SMS/WhatsApp/Email)  

### For Parents
✅ Real-time grade viewing  
✅ Fee payment (M-Pesa, Bank, Cash, Card)  
✅ Attendance monitoring with alerts  
✅ Direct messaging with teachers  
✅ Student progress reports  

### For Students
✅ View grades & report cards  
✅ Check timetable  
✅ Fee balance tracking  
✅ Attendance history  

### Technical Features
✅ Offline support (PWA - works without internet)  
✅ Mobile-responsive (works on phones, tablets, laptops)  
✅ M-Pesa payment integration (East Africa)  
✅ SMS & WhatsApp notifications  
✅ PDF report generation  
✅ Excel import/export  
✅ Multi-language support (English, Swahili)  
✅ Dark mode  

---

## 👨‍💻 Development Guide

### Available Commands

```bash
# Development
npm run dev              # Start dev server (hot reload enabled)
npm run build            # Build for production
npm run preview          # Preview production build locally

# Code Quality
npm run lint             # Check code for errors
npm run type-check       # Check TypeScript types
npm run format           # Format code (if configured)

# Testing
npm test                 # Run unit & integration tests
npm run test:coverage    # Generate test coverage report
npm run test:e2e         # Run end-to-end tests
npm run test:e2e:ui      # E2E tests with visual UI

# Database (Advanced)
npm run db:reset         # Reset local database
npm run db:seed          # Add sample data
```

### Making Changes

1. **Create a new branch**
   ```bash
   git checkout -b feature/my-new-feature
   ```

2. **Make your changes**
   - Edit files in `/src` for frontend
   - Edit files in `/supabase/functions` for backend

3. **Test your changes**
   ```bash
   npm test
   npm run test:e2e
   ```

4. **Commit and push**
   ```bash
   git add .
   git commit -m "Add: My new feature"
   git push origin feature/my-new-feature
   ```

5. **Create a Pull Request** on GitHub

### Coding Standards

- **Use TypeScript** - Add types to all functions
- **Component naming** - PascalCase (e.g., `StudentCard.tsx`)
- **Hook naming** - Start with `use` (e.g., `useStudents.ts`)
- **File organization** - One component per file
- **Styling** - Use Tailwind classes (avoid custom CSS)
- **Comments** - Explain "why", not "what"

---

## 🧪 Testing

### Unit Tests
Test individual functions/components in isolation.

```bash
npm test                    # Run all tests
npm test StudentCard        # Run specific test
npm run test:coverage       # Check code coverage
```

### E2E Tests
Test the entire app like a real user would.

```bash
npx playwright install      # First time only - installs browsers
npm run test:e2e            # Run all E2E tests
npm run test:e2e:ui         # Visual test runner
```

**Test files location:**
- Unit tests: `/src/tests/`
- E2E tests: `/e2e/`

---

## 🚢 Deployment

### Option 1: Lovable (Recommended - Easiest)
1. Click **"Publish"** button in Lovable editor
2. Done! Your app is live at `yourapp.lovable.app`
3. Custom domain? Go to Settings → Domains

### Option 2: Vercel (Popular)
1. Connect GitHub repo to [Vercel](https://vercel.com)
2. Set environment variables (auto-configured by Lovable)
3. Deploy! Vercel auto-deploys on every push

### Option 3: Netlify
1. Connect GitHub repo to [Netlify](https://netlify.com)
2. Build command: `npm run build`
3. Publish directory: `dist`

### Option 4: Self-Hosted (Docker/VPS)
```bash
npm run build               # Creates /dist folder
# Copy /dist to your web server
# Serve with Nginx, Apache, or Node server
```

**Environment Variables**: Auto-configured by Lovable Cloud. No manual setup needed!

---

## 📚 Documentation

Comprehensive guides in `/docs`:

| Document | For Whom | Purpose |
|----------|----------|---------|
| `ARCHITECTURE.md` | Developers | Technical architecture deep-dive |
| `GETTING_STARTED.md` | Beginners | Step-by-step setup guide |
| `DEPLOYMENT_CHECKLIST.md` | DevOps | Pre-launch checklist |
| `SECURITY_SETUP_GUIDE.md` | Admins | Security configuration |
| `INTEGRATION_TESTING_GUIDE.md` | QA | Testing strategies |
| `MPESA_INTEGRATION_GUIDE.md` | Backend | M-Pesa payment setup |
| `SMS_INTEGRATION_GUIDE.md` | Backend | SMS configuration |
| `OPERATIONS_PLAYBOOK.md` | Support | Troubleshooting guide |
| `USER_TRAINING_GUIDE.md` | End Users | How to use the system |

---

## 🔒 Security

- ✅ **Row-Level Security (RLS)** - Database-level isolation per school
- ✅ **JWT Authentication** - Secure, stateless tokens
- ✅ **Role-Based Access Control (RBAC)** - Users see only what they should
- ✅ **SQL Injection Protection** - Parameterized queries
- ✅ **XSS Protection** - Input sanitization
- ✅ **HTTPS Only** - Encrypted connections in production
- ✅ **Audit Logging** - Track all critical actions
- ✅ **Secrets Management** - Environment variables, never hardcoded

---

## 🌍 Browser Support

| Browser | Minimum Version |
|---------|----------------|
| Chrome | 120+ |
| Safari | 17+ |
| Firefox | 121+ |
| Edge | 120+ |

**Mobile Support**: iOS 16+, Android 12+

---

## 🤝 Contributing

We welcome contributions! Please see `CONTRIBUTING.md` for:
- Code of conduct
- How to submit issues
- Pull request process
- Coding standards

---

## 📄 License

MIT License - See `LICENSE` file for details.

---

## 🆘 Need Help?

- **Bugs**: Open an issue on GitHub
- **Questions**: Check `/docs` folder first
- **Feature Requests**: Open a GitHub discussion
- **Security Issues**: Email security@yourcompany.com (don't open public issues!)

---

## 🙏 Credits

Built with ❤️ using [Lovable](https://lovable.dev) - The AI-powered full-stack platform.

**Core Technologies:**
- [React](https://react.dev)
- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev)
- [Tailwind CSS](https://tailwindcss.com)
- [Supabase](https://supabase.com)
- [shadcn/ui](https://ui.shadcn.com)

---

**⭐ Star this repo if you find it helpful!**
