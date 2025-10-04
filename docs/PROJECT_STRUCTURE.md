# 📁 Project Structure

This document explains the organization of the codebase for easy navigation and maintenance.

---

## 🏗️ Architecture Overview

```
school-management-system/
├── src/
│   ├── components/          # React components organized by feature
│   ├── pages/              # Page-level components (routes)
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Utility functions and helpers
│   ├── integrations/       # External service integrations
│   ├── types/              # TypeScript type definitions
│   └── App.tsx             # Main application component
├── supabase/               # Backend configuration
├── public/                 # Static assets
└── docs/                   # Documentation
```

---

## 📂 Detailed Structure

### `/src/components/`
React components organized by feature domain:

```
components/
├── admin/              # Admin-specific features
│   ├── Dashboard.tsx
│   ├── Settings.tsx
│   └── ProductionReadiness.tsx
├── students/           # Student management
│   ├── StudentList.tsx
│   ├── StudentForm.tsx
│   └── StudentProfile.tsx
├── academic/           # Academic features
│   ├── ProgramList.tsx
│   ├── CourseManagement.tsx
│   └── DepartmentView.tsx
├── grades/             # Grades & assessments
│   ├── GradeEntry.tsx
│   ├── AssessmentWorkflow.tsx
│   └── ReportCards.tsx
├── finance/            # Financial management
│   ├── InvoiceList.tsx
│   ├── PaymentProcessing.tsx
│   └── MpesaIntegration.tsx
├── attendance/         # Attendance tracking
├── library/            # Library management
├── auth/               # Authentication components
│   ├── LoginForm.tsx
│   ├── SignupForm.tsx
│   └── RoleGuard.tsx
└── ui/                 # Reusable UI components (shadcn)
    ├── button.tsx
    ├── card.tsx
    ├── dialog.tsx
    └── ...
```

**Design Principles:**
- Each feature has its own folder
- Components are small and focused
- Shared UI components in `/ui/`
- No deeply nested folders (max 2 levels)

---

### `/src/pages/`
Page-level components mapped to routes:

```
pages/
├── Index.tsx           # Landing page (/)
├── Login.tsx           # Login page (/login)
├── Dashboard.tsx       # Main dashboard (/dashboard)
├── Students.tsx        # Students page (/students)
├── Academic.tsx        # Academic management (/academic)
├── Finance.tsx         # Finance page (/finance)
├── Grades.tsx          # Grades page (/grades)
└── ...
```

**Routing:** Uses React Router v6 in `App.tsx`

---

### `/src/hooks/`
Custom React hooks for reusable logic:

```
hooks/
├── useAuth.ts          # Authentication state
├── useRoles.ts         # User roles management
├── useStudents.ts      # Student data fetching
├── useInvoices.ts      # Invoice management
├── useToast.ts         # Toast notifications
└── ...
```

**Why Hooks?**
- Separate business logic from UI
- Reusable across components
- Easier testing
- Clean component code

---

### `/src/lib/`
Utility functions and configuration:

```
lib/
├── utils.ts                    # General utilities (cn, formatters)
├── supabase.ts                 # Supabase client wrapper
├── validations.ts              # Form validation schemas
├── productionValidation.ts     # Deployment readiness tests
├── constants.ts                # App-wide constants
└── ...
```

**Guidelines:**
- Pure functions only
- Well-documented
- Unit testable
- No React dependencies

---

### `/src/integrations/`
External service integrations:

```
integrations/
├── supabase/
│   ├── client.ts       # Auto-generated Supabase client
│   └── types.ts        # Auto-generated database types
└── ...
```

**Note:** Files in this folder are mostly auto-generated. Do not edit manually.

---

### `/src/types/`
TypeScript type definitions:

```
types/
├── student.ts          # Student-related types
├── invoice.ts          # Invoice types
├── assessment.ts       # Assessment types
├── user.ts             # User & auth types
└── index.ts            # Exports all types
```

**Best Practices:**
- One file per domain
- Export from `index.ts`
- Use interfaces for objects
- Use types for unions/primitives

---

### `/supabase/`
Backend configuration (Lovable Cloud/Supabase):

```
supabase/
├── migrations/         # Database schema migrations (auto-generated)
└── config.toml         # Supabase configuration (auto-generated)
```

**⚠️ Important:** 
- Do NOT edit these files manually
- Changes managed through Lovable tools
- Migrations auto-generated from database changes

---

### `/public/`
Static assets served directly:

```
public/
├── favicon.ico
├── placeholder.svg
└── ...
```

---

### `/docs/`
Project documentation:

```
docs/
├── PROJECT_STRUCTURE.md              # This file
├── DEPLOYMENT_PORTABILITY_GUIDE.md   # Deployment options
└── DEPLOYMENT_READINESS_REPORT.md    # Test results
```

---

## 🎯 Component Design Patterns

### 1. Feature Components
Located in `/src/components/{feature}/`

**Example:** `StudentList.tsx`
```tsx
export function StudentList() {
  const { students, isLoading } = useStudents();
  
  if (isLoading) return <Skeleton />;
  
  return (
    <Card>
      {students.map(student => (
        <StudentCard key={student.id} student={student} />
      ))}
    </Card>
  );
}
```

### 2. Page Components
Located in `/src/pages/`

**Example:** `Students.tsx`
```tsx
export default function Students() {
  return (
    <Layout>
      <PageHeader title="Students" />
      <StudentList />
    </Layout>
  );
}
```

### 3. Custom Hooks
Located in `/src/hooks/`

**Example:** `useStudents.ts`
```tsx
export function useStudents() {
  return useQuery({
    queryKey: ['students'],
    queryFn: () => fetchStudents(),
  });
}
```

---

## 🔧 Configuration Files

### Root Level
```
├── package.json        # Dependencies and scripts
├── tsconfig.json       # TypeScript configuration
├── vite.config.ts      # Vite build configuration
├── tailwind.config.ts  # Tailwind CSS configuration
├── components.json     # shadcn/ui configuration
└── .env                # Environment variables (auto-generated)
```

### Build Output
```
dist/                   # Production build output (git-ignored)
```

---

## 🚀 Running the Project

### Development
```bash
npm install
npm run dev
```

### Production Build
```bash
npm run build
npm run preview
```

### Type Checking
```bash
npm run type-check
```

---

## 📝 Naming Conventions

### Files
- **Components:** PascalCase (`StudentList.tsx`)
- **Hooks:** camelCase with 'use' prefix (`useStudents.ts`)
- **Utils:** camelCase (`formatCurrency.ts`)
- **Types:** PascalCase (`Student.ts`)

### Code
- **Components:** PascalCase (`StudentCard`)
- **Functions:** camelCase (`fetchStudents`)
- **Constants:** UPPER_SNAKE_CASE (`MAX_FILE_SIZE`)
- **Types/Interfaces:** PascalCase (`StudentProfile`)

---

## 🎨 Styling Approach

- **Framework:** Tailwind CSS
- **Components:** shadcn/ui (customizable)
- **Theme:** Defined in `tailwind.config.ts` and `src/index.css`
- **Semantic Tokens:** HSL color system for light/dark mode

---

## 🧪 Testing Structure

### Unit Tests (Future)
```
src/
├── components/
│   └── __tests__/
├── hooks/
│   └── __tests__/
└── lib/
    └── __tests__/
```

### Integration Tests
Located in `/src/tests/production-readiness/`

---

## 📦 Key Dependencies

- **React 18:** UI framework
- **TypeScript:** Type safety
- **Vite:** Build tool
- **React Router:** Routing
- **React Query:** Data fetching
- **Tailwind CSS:** Styling
- **shadcn/ui:** Component library
- **Supabase:** Backend (via Lovable Cloud)
- **Zod:** Schema validation
- **React Hook Form:** Form management

---

## 🔐 Environment Variables

Located in `.env` (auto-generated, never commit):

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_anon_key
```

**For deployment:** Set these in your hosting platform (Vercel, Netlify, etc.)

---

## 🤝 Contributing Guidelines

### Adding a New Feature
1. Create folder in `/src/components/{feature}/`
2. Create page in `/src/pages/`
3. Add route in `App.tsx`
4. Create types in `/src/types/{feature}.ts`
5. Add custom hooks in `/src/hooks/use{Feature}.ts`

### Best Practices
- Keep components small (< 200 lines)
- Extract logic into hooks
- Use TypeScript strictly
- Write meaningful comments
- Follow existing patterns

---

## 📚 Additional Resources

- [React Documentation](https://react.dev/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Tailwind CSS](https://tailwindcss.com/)
- [shadcn/ui](https://ui.shadcn.com/)
- [Supabase Docs](https://supabase.com/docs)

---

**Questions?** Check the inline code comments or reach out to the development team.
