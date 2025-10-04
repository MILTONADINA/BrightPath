# SchoolHub - School Management System

Modern, full-featured school management platform built for scale.

## Quick Start

```bash
npm install
npm run dev
```

The application will start on `http://localhost:8080`.

## Environment Configuration

Create `.env` from `.env.example` and configure:

| Variable | Description | Required |
|----------|-------------|----------|
| `VITE_SUPABASE_URL` | Database endpoint | Yes |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public API key | Yes |
| `VITE_SUPABASE_PROJECT_ID` | Project identifier | Yes |

## Available Scripts

```bash
npm run dev        # Start development server
npm run build      # Production build
npm run preview    # Preview production build
npm run lint       # Run ESLint
npm test           # Run test suite
npm run test:e2e   # Run E2E tests
```

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **UI**: Tailwind CSS, shadcn/ui
- **Backend**: Supabase (PostgreSQL, Auth, Storage, Edge Functions)
- **State**: TanStack Query
- **Routing**: React Router v6
- **Forms**: React Hook Form + Zod

## Features

- Multi-tenant architecture with RLS
- Role-based access control (RBAC)
- Student & staff management
- Grades & assessments with workflow
- Fee management & M-Pesa integration
- Attendance tracking
- Timetable generation
- Real-time notifications
- Parent portal
- Analytics & reporting
- Library management

## Project Structure

```
/src
  /components     # Reusable UI components
  /pages          # Route-mapped page components
  /hooks          # Custom React hooks
  /lib            # Utilities & helpers
  /contexts       # React context providers
  /integrations   # External service adapters
  
/supabase
  /functions      # Edge functions (backend logic)
  /migrations     # Database schema migrations
  
/e2e              # End-to-end tests
/public           # Static assets
/docs             # Additional documentation
```

## Deployment

**Host-Agnostic**: Deploy to any platform that supports Node.js static sites.

### Recommended Platforms:
- Vercel
- Netlify  
- Cloudflare Pages
- AWS Amplify
- Self-hosted (Docker/K8s)

Build output is standard static files in `/dist` - works everywhere.

## Testing

```bash
npm test                    # Run all tests
npm run test:watch          # Watch mode
npm run test:coverage       # Coverage report
npm run test:e2e            # E2E tests
```

## Security

- Row-Level Security (RLS) on all tables
- JWT-based authentication
- Role-based access control
- Audit logging for sensitive operations
- Encrypted sensitive data

## License

MIT

## Support

For issues and questions, see documentation in `/docs`.
