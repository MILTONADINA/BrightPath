# Onboarding for New Developers

## Welcome! 🎉

This guide will get you up and running with the BrightPath codebase.

## Day 1: Setup

### 1. Clone & Install

```bash
git clone https://github.com/yourusername/brightpath.git
cd brightpath
npm install
```

### 2. Environment Setup

```bash
cp .env.example .env.local
# Edit .env.local with Supabase credentials
```

### 3. Run Development Server

```bash
npm run dev
# Open http://localhost:5173
```

### 4. Run Tests

```bash
npm run test
npm run lint
npm run typecheck
```

## Day 2: Understand the Architecture

### Key Documents to Read

1. **ARCHITECTURE.md** - System overview
2. **FRONTEND-ARCHITECTURE.md** - React patterns
3. **MULTI-TENANCY.md** - Data isolation
4. **RBAC-AND-ENTITLEMENTS.md** - Permissions

### Key Directories

```
src/
├── components/ui/     # shadcn components (don't modify)
├── components/        # Custom components
├── pages/             # Route pages
├── hooks/             # React hooks
├── lib/               # Utilities
└── services/          # API layer
```

## Day 3: First Task

### Good First Issues

Look for issues labeled `good-first-issue`:

- UI improvements
- Bug fixes
- Test additions

### Workflow

1. Create branch: `git checkout -b feat/your-feature`
2. Make changes
3. Run tests: `npm run test`
4. Create PR

## Coding Standards

### TypeScript

- Strict mode enabled
- No `any` types
- Explicit return types on functions

### React

- Functional components only
- Custom hooks for logic
- React Query for data fetching

### Testing

- Test file next to source
- Minimum 80% coverage for new code

## Getting Help

- **Slack**: #brightpath-dev
- **Docs**: Read this folder first
- **Code**: Look for similar patterns

## Useful Commands

| Command            | Purpose              |
| ------------------ | -------------------- |
| `npm run dev`      | Start dev server     |
| `npm run test`     | Run unit tests       |
| `npm run test:e2e` | Run E2E tests        |
| `npm run lint:fix` | Auto-fix lint issues |
