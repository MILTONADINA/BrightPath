# CI Local Testing Guide

This guide explains how to run the CI pipeline locally before pushing to GitHub.

## Overview

The CI pipeline runs the following checks:
1. Type checking
2. Linting
3. Unit tests
4. Test coverage
5. Production build
6. RLS policy verification

## Running CI Locally

### Prerequisites

- Node.js 20.x or higher
- npm installed
- Clean git working directory (recommended)

### Quick Run - All CI Steps

Run all CI steps in sequence:

```bash
# Install dependencies (if not already installed)
npm ci

# Run all checks
npm run typecheck && \
npm run lint && \
npm run test && \
npm run test:coverage && \
npm run build
```

### Individual Commands

Run CI steps individually for faster iteration:

#### 1. Type Checking
```bash
npm run typecheck
```
Validates TypeScript types without emitting files.

#### 2. Linting
```bash
npm run lint
```
Checks code style and quality using ESLint.

#### 3. Unit Tests
```bash
npm run test
```
Runs all unit tests with Vitest.

#### 4. Test Coverage
```bash
npm run test:coverage
```
Generates test coverage report in `coverage/` directory.

To view the HTML coverage report:
```bash
# After running coverage
open coverage/index.html  # macOS
xdg-open coverage/index.html  # Linux
start coverage/index.html  # Windows
```

#### 5. Production Build
```bash
npm run build
```
Creates optimized production build in `dist/` directory.

#### 6. RLS Policy Check
```bash
# Ensure all public tables have RLS enabled
if grep -r "CREATE TABLE public\." supabase/migrations/ | grep -v "ENABLE ROW LEVEL SECURITY"; then
  echo "❌ Found tables without RLS enabled"
  exit 1
fi
echo "✅ All tables have RLS enabled"
```

## Test-Driven Development

For active development with automatic test re-runs:

```bash
# Watch mode - tests re-run on file changes
npm run test:watch

# UI mode - interactive test runner with browser interface
npm run test:ui
```

## Using act (Optional)

`act` is a tool that runs GitHub Actions locally using Docker.

### Installation

**macOS:**
```bash
brew install act
```

**Linux:**
```bash
curl https://raw.githubusercontent.com/nektos/act/master/install.sh | sudo bash
```

**Windows:**
```bash
choco install act-cli
```

### Running with act

```bash
# Run all workflows
act

# Run specific workflow
act -W .github/workflows/ci.yml

# Run specific job
act -j build-and-test

# Use specific platform
act -P ubuntu-latest=ghcr.io/catthehacker/ubuntu:act-latest
```

### act Configuration

Create `.actrc` in project root for default settings:

```
-P ubuntu-latest=ghcr.io/catthehacker/ubuntu:act-latest
--container-architecture linux/amd64
```

### Limitations of act

- Not 100% identical to GitHub Actions environment
- Some GitHub-specific features may not work
- Requires Docker to be running
- Can be slower than native npm commands

**Recommendation:** Use native npm scripts for daily development; use `act` for final verification before pushing.

## Troubleshooting

### Type Check Failures

If `npm run typecheck` fails:

1. Check for TypeScript errors in your IDE
2. Run `npx tsc --noEmit --listFiles` to see which files are being checked
3. Ensure all imports are correctly typed

### Test Failures

If tests fail:

1. Run tests in watch mode: `npm run test:watch`
2. Run specific test file: `npx vitest run path/to/test.test.ts`
3. Check test setup in `src/tests/setup.ts`

### Build Failures

If build fails:

1. Clear cache: `rm -rf node_modules/.vite`
2. Reinstall: `rm -rf node_modules && npm install`
3. Check for circular dependencies or import issues

### Coverage Issues

If coverage generation fails:

1. Ensure vitest v8 coverage is installed: `npm install -D @vitest/coverage-v8`
2. Check vitest.config.ts coverage configuration

## CI Pipeline Flow

```
┌─────────────────┐
│  Checkout Code  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Setup Node 20  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   npm ci        │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Type Check     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│     Lint        │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Run Tests     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Coverage       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Upload Report  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│     Build       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  RLS Check      │
└─────────────────┘
```

## Best Practices

1. **Run before committing:** Always run at least `npm run typecheck && npm run lint && npm run test` before committing
2. **Use pre-commit hooks:** Consider setting up Husky for automatic pre-commit checks
3. **Watch mode during dev:** Use `npm run test:watch` during active development
4. **Check coverage:** Aim for >80% coverage on new code
5. **Clean builds:** Occasionally run `npm ci` instead of `npm install` to ensure dependency consistency

## CI Status Badges

Add to README.md:

```markdown
[![CI](https://github.com/your-org/your-repo/actions/workflows/ci.yml/badge.svg)](https://github.com/your-org/your-repo/actions/workflows/ci.yml)
```

## Related Documentation

- [Testing Guide](./TESTING.md) - Comprehensive testing documentation
- [Contributing](../CONTRIBUTING.md) - Contribution guidelines
- [Security](../SECURITY.md) - Security practices

## Support

If you encounter issues with the CI pipeline:

1. Check this guide first
2. Review CI logs in GitHub Actions
3. Ask in team chat or create an issue
4. Check [GitHub Actions documentation](https://docs.github.com/en/actions)
