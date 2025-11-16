# Contributing to BrightPath

Thank you for your interest in contributing to BrightPath! This document provides guidelines and instructions for contributing.

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/YOUR_USERNAME/BrightPath.git`
3. Install dependencies: `npm install`
4. Create a branch: `git checkout -b feature/your-feature-name`

## Development Workflow

### Code Style

- Use TypeScript strict mode
- Follow existing code patterns and conventions
- Use meaningful variable and function names
- Add comments for complex logic
- Keep functions focused and small

### Testing

- Write tests for new features
- Ensure all tests pass: `npm run test`
- Run linting: `npm run lint`
- Check types: `npm run typecheck`

### Commits

Use conventional commit messages:

```
feat: add new feature
fix: fix bug
docs: update documentation
style: formatting changes
refactor: code refactoring
test: add tests
chore: maintenance tasks
```

### Pull Requests

1. Ensure your code passes all checks
2. Update documentation if needed
3. Add tests for new features
4. Write a clear PR description
5. Reference any related issues

## Project Structure

- `src/components/` - React components
- `src/pages/` - Page components
- `src/hooks/` - Custom hooks
- `src/lib/` - Utility functions
- `supabase/migrations/` - Database migrations
- `supabase/functions/` - Edge functions

## Code of Conduct

- Be respectful and inclusive
- Provide constructive feedback
- Focus on what's best for the project
- Help others learn and grow

## Questions?

Open an issue or start a discussion on GitHub.

