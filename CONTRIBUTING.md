# 🤝 Contributing to BrightPath (SchoolHub)

Thank you for your interest in contributing! This document provides guidelines and instructions for contributing to this project.

---

## 📋 Table of Contents

1. [Code of Conduct](#code-of-conduct)
2. [Getting Started](#getting-started)
3. [Development Setup](#development-setup)
4. [Making Changes](#making-changes)
5. [Pull Request Process](#pull-request-process)
6. [Coding Standards](#coding-standards)
7. [Testing Requirements](#testing-requirements)
8. [Security Guidelines](#security-guidelines)

---

## 📜 Code of Conduct

### Our Standards:
- ✅ Be respectful and inclusive
- ✅ Welcome newcomers
- ✅ Focus on constructive feedback
- ✅ Prioritize project goals over personal preferences

---

## 🚀 Getting Started

### Prerequisites:
- Node.js 20+ and npm 9+
- Git installed
- Basic TypeScript/React knowledge
- Supabase account (optional for backend development)

### Quick Start:
```bash
# 1. Fork and clone
git clone https://github.com/YOUR-USERNAME/BrightPath.git
cd BrightPath

# 2. Install dependencies
npm install

# 3. Set up environment
cp env.example.txt .env
# Edit .env with your credentials (or work in offline mode)

# 4. Start development server
npm run dev

# 5. Open http://localhost:8080
```

---

## 💻 Development Setup

### Environment Configuration:

**Required for full functionality:**
- `VITE_SUPABASE_URL` - Your Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` - Your Supabase anon key
- `VITE_STORAGE_ENCRYPTION_KEY` - Generate with: `openssl rand -base64 32`

**Optional:**
- `VITE_SENTRY_DSN` - Error monitoring
- `VITE_ENABLE_PWA` - Progressive Web App features
- `VITE_ENABLE_WEB_VITALS` - Performance monitoring

### Without Supabase:
The app runs in offline/demo mode - perfect for UI development!

---

## 🔨 Making Changes

### Branch Naming Convention:
```
feature/add-new-feature
fix/resolve-bug-name
hotfix/critical-security-fix
docs/update-readme
refactor/improve-component-name
test/add-unit-tests
chore/update-dependencies
```

### Commit Message Format:
```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code formatting (no functional changes)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks
- `perf`: Performance improvements
- `security`: Security fixes

**Examples:**
```
feat(students): add bulk enrollment feature

- Add CSV upload functionality
- Implement validation for student data
- Add progress tracking UI

Closes #123
```

```
fix(auth): resolve router context error in ErrorBoundary

- Remove withNavigation HOC dependency
- Use window.location for navigation
- Move ErrorBoundary inside Router context

Fixes #456
```

---

## 🔄 Pull Request Process

### Before Creating PR:

1. **Update from main:**
```bash
git checkout main
git pull origin main
git checkout your-branch
git rebase main
```

2. **Run all checks:**
```bash
npm run typecheck  # Must pass
npm run lint       # Must pass
npm run test       # Must pass
npm run build      # Must succeed
```

3. **Test manually:**
- Test your changes in browser
- Test on mobile viewport
- Test keyboard navigation
- Verify no console errors

### Creating PR:

1. Push your branch to GitHub
2. Create Pull Request to `main` branch
3. Fill out PR template completely
4. Link related issues
5. Request review from @MILTONADINA

### PR Requirements:

✅ **Must Have:**
- Passing CI checks (typecheck, lint, test, build)
- Test coverage maintained or improved
- No breaking changes (or documented with migration guide)
- Updated documentation (if applicable)

✅ **Should Have:**
- Unit tests for new functionality
- Integration tests for critical paths
- Accessibility tested
- Performance impact considered

---

## 📏 Coding Standards

### TypeScript:
- ✅ Use strict mode (enforced by tsconfig)
- ✅ No `any` types (use `unknown` and type guards)
- ✅ Explicit return types for functions
- ✅ JSDoc comments for public APIs

### React:
- ✅ Functional components with hooks
- ✅ Proper dependency arrays in useEffect
- ✅ Clean up side effects (event listeners, timers)
- ✅ Use semantic HTML
- ✅ Add ARIA labels for accessibility

### Styling:
- ✅ Use Tailwind utility classes
- ✅ Use semantic design tokens (e.g., `bg-primary` not `bg-blue-500`)
- ✅ Never use inline styles or `style` prop
- ✅ Responsive by default (mobile-first)

### Database:
- ✅ Always include `tenant_id` in inserts
- ✅ Filter queries by `tenant_id` or `school_id`
- ✅ Use parameterized queries (Supabase handles this)
- ✅ Never use string interpolation in queries

### Security:
- ✅ Sanitize all user input
- ✅ Use `crypto.randomUUID()` for IDs (not `Math.random()`)
- ✅ Never log sensitive data
- ✅ Always validate permissions

---

## 🧪 Testing Requirements

### Unit Tests:
```typescript
// Required for:
- All utility functions
- Complex business logic
- Data transformations
- Validation functions

// Example:
describe('sanitizeInput', () => {
  it('should remove HTML tags', () => {
    expect(sanitizeInput('<script>alert(1)</script>')).toBe('');
  });
});
```

### Integration Tests:
```typescript
// Required for:
- Database operations
- API interactions
- Payment flows
- Authentication flows

// Example:
describe('Student Creation', () => {
  it('should create student with tenant_id', async () => {
    const student = await createStudent({ name: 'John Doe' });
    expect(student.tenant_id).toBeTruthy();
  });
});
```

### E2E Tests:
```typescript
// Required for:
- Critical user journeys
- Payment flows
- Authentication flows

// Example:
test('User can sign up and create school', async ({ page }) => {
  await page.goto('/auth');
  // ... test steps
  await expect(page).toHaveURL('/dashboard');
});
```

---

## 🔒 Security Guidelines

### Authentication:
- Never store passwords in plain text
- Always use Supabase auth methods
- Implement rate limiting for sensitive operations
- Log all authentication events

### Authorization:
- Check permissions for every operation
- Use RBAC (Role-Based Access Control)
- Verify tenant_id matches user's tenant
- Never trust client-side permissions

### Data Protection:
- Encrypt sensitive data in storage
- Use HTTPS only
- Implement CSP headers
- Sanitize all outputs

### Payment Security:
- Validate webhook signatures
- Use idempotency keys
- Never trust client-sent amounts
- Log all payment operations

---

## 📝 Documentation Requirements

### Code Comments:
```typescript
/**
 * Calculate student's GPA
 * @param grades - Array of grade objects
 * @param weights - Optional weight per course
 * @returns GPA on 4.0 scale
 */
function calculateGPA(grades: Grade[], weights?: number[]): number {
  // Implementation
}
```

### Component Documentation:
```typescript
/**
 * Student card component with actions
 *
 * @example
 * <StudentCard
 *   student={studentData}
 *   onEdit={handleEdit}
 *   onDelete={handleDelete}
 * />
 */
export function StudentCard({ student, onEdit, onDelete }: Props) {
  // Implementation
}
```

---

## ♿ Accessibility Requirements

### Every Interactive Element Must:
- ✅ Have accessible name (aria-label or text content)
- ✅ Support keyboard navigation
- ✅ Have visible focus indicator
- ✅ Be reachable via Tab key
- ✅ Have minimum 44x44px touch target (mobile)

### Forms Must:
- ✅ Have associated labels
- ✅ Show error messages with aria-describedby
- ✅ Announce validation errors
- ✅ Support autocomplete attributes

### Testing:
```bash
npm run test:a11y  # Must pass
```

---

## 🎨 UI/UX Guidelines

### Design System:
- Use shadcn/ui components (in `src/components/ui/`)
- Follow existing patterns and layouts
- Maintain consistent spacing (Tailwind scale)
- Use semantic color tokens

### Responsive Design:
- Mobile-first approach
- Test on: 320px, 768px, 1024px, 1920px
- Use Tailwind breakpoints: `sm:`, `md:`, `lg:`, `xl:`

### Performance:
- Lazy load routes and heavy components
- Optimize images (use proper formats and sizes)
- Keep bundle size reasonable
- Monitor Core Web Vitals

---

## 🚦 Review Process

### What Reviewers Check:

#### Code Quality:
- [ ] Follows coding standards
- [ ] TypeScript strict mode compliant
- [ ] No console.log statements
- [ ] Proper error handling

#### Security:
- [ ] Input validation present
- [ ] SQL injection prevented
- [ ] Tenant isolation maintained
- [ ] No sensitive data exposed

#### Testing:
- [ ] Tests added for new functionality
- [ ] All tests passing
- [ ] Coverage maintained
- [ ] Edge cases considered

#### Performance:
- [ ] No performance regressions
- [ ] Database queries optimized
- [ ] No memory leaks
- [ ] Bundle size acceptable

---

## 🐛 Bug Fix Guidelines

### Bug Fix Checklist:
1. Create issue describing the bug
2. Create fix branch: `fix/bug-name`
3. Write failing test that reproduces bug
4. Implement fix
5. Verify test now passes
6. Add regression test
7. Submit PR with issue reference

---

## ✨ Feature Development Guidelines

### Feature Checklist:
1. Discuss feature in issue first
2. Get approval from maintainer
3. Create feature branch
4. Implement with tests
5. Update documentation
6. Submit PR with detailed description

---

## 🏃 Quick Commands

```bash
# Development
npm run dev              # Start dev server
npm run build            # Production build
npm run preview          # Preview production build

# Quality Checks
npm run typecheck        # TypeScript check
npm run lint             # ESLint check
npm run check:env        # Environment check

# Testing
npm run test             # Run unit tests
npm run test:watch       # Watch mode
npm run test:coverage    # With coverage
npm run test:a11y        # Accessibility tests
npm run test:e2e         # E2E tests (Playwright)
```

---

## 💬 Getting Help

### Resources:
- **Documentation:** `/docs` directory
- **Setup Guide:** `ENVIRONMENT-SETUP-GUIDE.md`
- **Architecture:** `docs/ARCHITECTURE.md`
- **Database:** `docs/DATABASE_GUIDE.md`

### Ask Questions:
- Create a discussion on GitHub
- Tag maintainers in issues
- Check existing issues first

---

## 🏆 Recognition

Contributors will be:
- ✅ Listed in CONTRIBUTORS.md
- ✅ Credited in release notes
- ✅ Thanked in commit messages

---

## 📜 License

By contributing, you agree that your contributions will be licensed under the same license as the project.

---

## 🎯 Maintainer Notes

### For Maintainers Only:

#### Merging PRs:
- Require all CI checks passing
- Require 1+ approvals
- Use squash merge for clean history
- Update CHANGELOG.md

#### Releasing:
- Update version in package.json
- Create GitHub release with notes
- Tag with semver (v1.0.0)
- Deploy to production

---

**Thank you for contributing to BrightPath! 🎉**

**Questions?** Open an issue or discussion.

