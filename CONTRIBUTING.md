# Contributing to SchoolHub

Thank you for considering contributing to SchoolHub! This guide will help you get started.

---

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Commit Message Guidelines](#commit-message-guidelines)
- [Pull Request Process](#pull-request-process)
- [Testing Guidelines](#testing-guidelines)
- [Documentation](#documentation)

---

## 📜 Code of Conduct

### Our Pledge
We are committed to providing a welcoming and inspiring community for all. Please:
- ✅ Be respectful and inclusive
- ✅ Be patient with beginners
- ✅ Accept constructive criticism gracefully
- ✅ Focus on what's best for the community

### Unacceptable Behavior
- ❌ Harassment, trolling, or insulting comments
- ❌ Personal or political attacks
- ❌ Publishing others' private information
- ❌ Unprofessional conduct

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- Git
- Code editor (VS Code recommended)
- GitHub account

### Fork & Clone
1. **Fork** this repository on GitHub
2. **Clone** your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/schoolhub.git
   cd schoolhub
   ```
3. **Add upstream remote**:
   ```bash
   git remote add upstream https://github.com/ORIGINAL_OWNER/schoolhub.git
   ```

### Install Dependencies
```bash
npm install
```

### Run Development Server
```bash
npm run dev
```

---

## 🔄 Development Workflow

### 1. Create a Branch
Always create a new branch for your work:

```bash
git checkout -b feature/your-feature-name
```

**Branch naming conventions:**
- `feature/` - New features (e.g., `feature/add-parent-portal`)
- `fix/` - Bug fixes (e.g., `fix/grade-calculation-error`)
- `docs/` - Documentation (e.g., `docs/update-readme`)
- `refactor/` - Code refactoring (e.g., `refactor/student-hooks`)
- `test/` - Test additions (e.g., `test/add-attendance-tests`)

### 2. Make Changes
- Write clean, readable code
- Follow existing code style
- Add tests for new features
- Update documentation if needed

### 3. Test Your Changes
```bash
# Run unit tests
npm test

# Run E2E tests
npm run test:e2e

# Check types
npm run type-check

# Lint code
npm run lint
```

### 4. Commit Your Changes
```bash
git add .
git commit -m "Add: Brief description of your changes"
```

See [Commit Message Guidelines](#commit-message-guidelines) below.

### 5. Keep Your Branch Updated
```bash
git fetch upstream
git rebase upstream/main
```

### 6. Push to Your Fork
```bash
git push origin feature/your-feature-name
```

### 7. Open a Pull Request
- Go to the original repository on GitHub
- Click "New Pull Request"
- Select your branch
- Fill out the PR template
- Wait for review

---

## 📐 Coding Standards

### TypeScript
- **Always use TypeScript** (no `.js` files)
- **Add types to everything**:
  ```typescript
  // ✅ Good
  function calculateGrade(score: number, total: number): string {
    return ((score / total) * 100).toFixed(2);
  }
  
  // ❌ Bad
  function calculateGrade(score, total) {
    return ((score / total) * 100).toFixed(2);
  }
  ```
- **Use interfaces for objects**:
  ```typescript
  interface Student {
    id: string;
    name: string;
    grade: number;
  }
  ```

### React Components
- **Use functional components** (no class components)
- **One component per file**
- **PascalCase naming**: `StudentCard.tsx`
- **Props interface**:
  ```typescript
  interface StudentCardProps {
    student: Student;
    onEdit: (id: string) => void;
  }
  
  export function StudentCard({ student, onEdit }: StudentCardProps) {
    // ...
  }
  ```

### Hooks
- **Custom hooks start with `use`**: `useStudents.ts`
- **Place in `/src/hooks/`**
- **Return consistent shape**:
  ```typescript
  export function useStudents() {
    const query = useQuery({ /* ... */ });
    const mutation = useMutation({ /* ... */ });
    
    return {
      students: query.data,
      isLoading: query.isLoading,
      addStudent: mutation.mutate,
    };
  }
  ```

### Styling
- **Use Tailwind CSS** (avoid custom CSS)
- **Use semantic tokens** from `index.css`:
  ```tsx
  // ✅ Good
  <div className="bg-background text-foreground border-border">
  
  // ❌ Bad - hardcoded colors
  <div className="bg-white text-black border-gray-200">
  ```
- **Responsive design**:
  ```tsx
  <div className="w-full md:w-1/2 lg:w-1/3">
  ```

### File Organization
```
src/
├── components/
│   ├── students/           # Domain-specific components
│   │   ├── StudentCard.tsx
│   │   └── StudentDialog.tsx
│   └── shared/             # Reusable components
│       ├── Button.tsx
│       └── Modal.tsx
├── hooks/
│   ├── useStudents.ts
│   └── useGrades.ts
├── lib/
│   └── utils.ts            # Helper functions
└── pages/
    └── Students.tsx        # Full page components
```

### Comments
- **Explain "why", not "what"**:
  ```typescript
  // ✅ Good
  // We calculate the mean score here instead of in the DB
  // to avoid expensive aggregations on large datasets
  const meanScore = scores.reduce((a, b) => a + b) / scores.length;
  
  // ❌ Bad - obvious from code
  // Calculate mean score
  const meanScore = scores.reduce((a, b) => a + b) / scores.length;
  ```

---

## 📝 Commit Message Guidelines

### Format
```
<type>: <subject>

<optional body>
```

### Types
- `Add:` - New feature
- `Fix:` - Bug fix
- `Update:` - Update existing feature
- `Remove:` - Remove code/feature
- `Refactor:` - Code restructuring
- `Docs:` - Documentation only
- `Test:` - Test additions
- `Style:` - Formatting changes
- `Chore:` - Maintenance tasks

### Examples
```bash
# Good commits
git commit -m "Add: Parent portal dashboard"
git commit -m "Fix: Grade calculation rounding error"
git commit -m "Update: Improve attendance heatmap performance"
git commit -m "Docs: Add M-Pesa integration guide"

# Bad commits (avoid these)
git commit -m "fixed bug"
git commit -m "updates"
git commit -m "WIP"
```

### Rules
- ✅ Use imperative mood ("Add" not "Added")
- ✅ Keep subject under 50 characters
- ✅ Don't end subject with period
- ✅ Separate subject from body with blank line
- ✅ Wrap body at 72 characters

---

## 🔀 Pull Request Process

### Before Submitting
- [ ] Code follows style guidelines
- [ ] Tests pass (`npm test` and `npm run test:e2e`)
- [ ] TypeScript checks pass (`npm run type-check`)
- [ ] Lint passes (`npm run lint`)
- [ ] Documentation updated (if needed)
- [ ] No merge conflicts with `main`

### PR Template
When opening a PR, include:

```markdown
## Description
Brief description of what this PR does.

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
How was this tested?

## Screenshots (if applicable)
Before/After screenshots for UI changes.

## Checklist
- [ ] Tests pass
- [ ] Types are correct
- [ ] Documentation updated
```

### Review Process
1. **Automated checks** run (tests, lint, type-check)
2. **Manual review** by maintainer
3. **Feedback** may be requested
4. **Approval** needed before merge
5. **Squash merge** to keep history clean

---

## 🧪 Testing Guidelines

### Unit Tests
Test individual functions/components.

**Location**: `/src/tests/`

**Example**:
```typescript
import { render, screen } from '@testing-library/react';
import { StudentCard } from '@/components/students/StudentCard';

describe('StudentCard', () => {
  it('displays student name', () => {
    const student = { id: '1', name: 'John Doe', grade: 10 };
    render(<StudentCard student={student} />);
    
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });
});
```

### E2E Tests
Test user workflows end-to-end.

**Location**: `/e2e/`

**Example**:
```typescript
import { test, expect } from '@playwright/test';

test('user can log in', async ({ page }) => {
  await page.goto('/');
  await page.fill('[name="email"]', 'test@example.com');
  await page.fill('[name="password"]', 'password123');
  await page.click('button[type="submit"]');
  
  await expect(page).toHaveURL('/dashboard');
});
```

### Coverage Requirements
- New features: **80%+ coverage**
- Critical paths (auth, payments): **90%+ coverage**
- Check coverage: `npm run test:coverage`

---

## 📖 Documentation

### When to Update Docs
- ✅ Adding new features
- ✅ Changing API behavior
- ✅ Updating environment variables
- ✅ Adding dependencies
- ✅ Changing deployment process

### Documentation Files
- `README.md` - Project overview (update for major changes)
- `CONTRIBUTING.md` - This file
- `/docs/` - Detailed guides (add new guides here)
- Inline comments - For complex logic

### Writing Style
- **Be clear and concise**
- **Use examples**
- **Assume beginner knowledge**
- **Use diagrams** when helpful
- **Keep updated** (outdated docs are worse than no docs)

---

## 🐛 Reporting Bugs

### Before Submitting
1. **Search existing issues** - Maybe it's already reported
2. **Check if it's fixed** - Try latest version
3. **Minimal reproduction** - Isolate the problem

### Bug Report Template
```markdown
## Description
Clear description of the bug.

## Steps to Reproduce
1. Go to '...'
2. Click on '...'
3. See error

## Expected Behavior
What should happen?

## Actual Behavior
What actually happens?

## Environment
- Browser: Chrome 120
- OS: macOS 14
- Version: v1.2.3

## Screenshots
If applicable.

## Additional Context
Any other relevant info.
```

---

## 💡 Feature Requests

We love new ideas! Please include:
- **Use case** - Why is this needed?
- **Proposed solution** - How would it work?
- **Alternatives** - What else did you consider?
- **Impact** - Who benefits? How many users?

---

## 🎯 Good First Issues

New to the project? Look for issues labeled:
- `good first issue` - Easy, well-defined tasks
- `beginner-friendly` - No deep knowledge required
- `documentation` - Improve docs (always helpful!)

---

## 📞 Questions?

- **General questions**: Open a GitHub Discussion
- **Bug reports**: Open a GitHub Issue
- **Security issues**: Email security@yourcompany.com (private)
- **Chat**: Join our Discord/Slack (if available)

---

## 🙏 Thank You!

Every contribution, no matter how small, makes this project better. We appreciate your time and effort!

**Happy coding!** 🚀
