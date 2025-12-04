# Contributing to BrightPath

Thank you for your interest in contributing to BrightPath! This document provides guidelines and instructions for contributing.

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

## Getting Started

### Prerequisites

- **Node.js** 20+ and **npm** 9+
- **Git** for version control
- **Supabase Account** (for backend services)
- Basic knowledge of React, TypeScript, and SQL

### Setup Development Environment

1. **Fork the repository** on GitHub

2. **Clone your fork:**
   ```bash
   git clone https://github.com/YOUR_USERNAME/BrightPath.git
   cd BrightPath
   ```

3. **Install dependencies:**
   ```bash
   npm install
   ```

4. **Set up environment variables:**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your Supabase credentials
   ```

5. **Start development server:**
   ```bash
   npm run dev
   ```

6. **Verify setup:**
   ```bash
   npm run test
   npm run lint
   npm run typecheck
   ```

## Development Workflow

### Branch Naming

- `feature/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation updates
- `refactor/` - Code refactoring
- `test/` - Test additions/updates
- `chore/` - Maintenance tasks

### Code Style

- **TypeScript:** Use strict mode, avoid `any` types
- **React:** Follow React Hooks rules, use functional components
- **Naming:** Use descriptive names, follow existing conventions
- **Comments:** Add comments for complex logic, not obvious code
- **Formatting:** Code is auto-formatted on save (ESLint + Prettier)

### File Structure

- Keep components focused and small
- Extract reusable logic into custom hooks
- Place utilities in `src/lib/`
- Follow existing directory structure

### Testing

- **Write tests** for new features and bug fixes
- **Unit tests:** Use Vitest + React Testing Library
- **E2E tests:** Use Playwright for critical user flows
- **Accessibility:** Ensure WCAG 2.2 AA compliance

```bash
# Run tests
npm run test              # Unit tests
npm run test:e2e          # E2E tests
npm run test:a11y         # Accessibility tests
npm run test:coverage     # Coverage report
```

### Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types:**
- `feat:` - New feature
- `fix:` - Bug fix
- `docs:` - Documentation changes
- `style:` - Formatting, missing semicolons, etc.
- `refactor:` - Code refactoring
- `test:` - Adding/updating tests
- `chore:` - Maintenance tasks

**Examples:**
```
feat(students): add bulk enrollment feature
fix(auth): resolve session timeout issue
docs(readme): update installation instructions
test(payments): add E2E tests for M-Pesa integration
```

### Pull Requests

1. **Update your fork:**
   ```bash
   git checkout main
   git pull upstream main
   ```

2. **Create a feature branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```

3. **Make your changes** and commit:
   ```bash
   git add .
   git commit -m "feat: add your feature"
   ```

4. **Push to your fork:**
   ```bash
   git push origin feature/your-feature-name
   ```

5. **Open a Pull Request** on GitHub

### PR Requirements

- ✅ All tests pass (`npm run test`)
- ✅ Linting passes (`npm run lint`)
- ✅ Type checking passes (`npm run typecheck`)
- ✅ Documentation updated (if needed)
- ✅ Clear PR description with:
  - What changes were made
  - Why the changes were made
  - How to test the changes
  - Screenshots (for UI changes)

### Review Process

1. PR will be reviewed by maintainers
2. Address any feedback or requested changes
3. Once approved, PR will be merged
4. Thank you for contributing! 🎉

## Development Guidelines

### Multi-Tenancy

- Always include `tenant_id` in database operations
- Use RLS policies for data isolation
- Test with multiple tenants

### Offline Support

- Ensure features work offline when possible
- Use `useOfflineSync` hook for mutations
- Queue operations when offline

### Security

- Never commit secrets or API keys
- Follow security best practices
- Review [SECURITY.md](SECURITY.md) for guidelines

### Performance

- Use React.lazy() for code splitting
- Optimize database queries
- Minimize bundle size

### Accessibility

- Use semantic HTML
- Add ARIA labels where needed
- Ensure keyboard navigation
- Test with screen readers

## Questions?

- Check [FAQ.md](FAQ.md) for common questions
- Review [docs/technical/](docs/technical/) for detailed technical documentation
- Open an issue for bugs or feature requests
- Contact maintainers for guidance

## Recognition

Contributors will be recognized in:
- README.md contributors section
- Release notes
- Project documentation

Thank you for contributing to BrightPath! 🙏

