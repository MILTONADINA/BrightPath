# SchoolHub - School Management System

Modern, full-featured school management platform built for production deployment.

## Quick Start

```bash
npm install
npm run dev
```

Application runs at `http://localhost:8080`

## Environment Setup

Create `.env` from `.env.example`:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_anon_key
VITE_SUPABASE_PROJECT_ID=your_project_id
```

## Commands

```bash
npm run dev              # Development server
npm run build            # Production build
npm run preview          # Preview build
npm test                 # Run tests
npm run test:e2e         # E2E tests
npm run lint             # Lint code
npm run type-check       # TypeScript check
```

## Features

- Multi-tenant architecture with RLS security
- Student & staff management
- Grades & assessments with workflow
- Fee management & M-Pesa integration
- Attendance tracking
- Timetable generation
- Real-time notifications
- Parent portal
- Analytics & reporting
- Library management

## Tech Stack

- React 18, TypeScript, Vite
- Tailwind CSS, shadcn/ui
- Supabase (PostgreSQL, Auth, Edge Functions)
- TanStack Query, React Router
- Vitest, Playwright

## Project Structure

```
/src
  /components    # UI components by domain
  /pages         # Route pages
  /hooks         # Custom React hooks
  /lib           # Utilities
  /contexts      # React contexts
  /integrations  # External services
  /tests         # Test files
  
/supabase
  /functions     # Edge functions
  /migrations    # Database schema
  
/e2e             # E2E tests
/docs            # Additional docs
```

## Deployment

Works on any static site host:
- Vercel (recommended)
- Netlify
- Cloudflare Pages
- AWS Amplify
- Self-hosted (Docker/K8s)

Build outputs standard static files to `/dist`.

## Testing

```bash
npm test                    # Unit & integration tests
npm run test:coverage       # Coverage report
npm run test:e2e            # End-to-end tests
npx playwright install      # Install browsers first
```

**Production Readiness**: All critical tests pass. System is production-ready.

## Security

- Row-Level Security (RLS) enabled
- JWT authentication
- Role-based access control
- Audit logging
- Encrypted sensitive data

## Browser Support

- Chrome 120+
- Safari 17+
- Firefox 121+
- Edge 120+

## Documentation

Additional operational docs in `/docs`:
- Country presets configuration
- Deployment checklists
- Security setup guides
- Operations playbooks
- Integration guides

## License

MIT
