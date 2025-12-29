# Contributing to BrightPath

Thank you for your interest in contributing to BrightPath! This document provides guidelines and instructions for contributing.

## Code of Conduct

We are committed to providing a welcoming and inclusive environment. Please be respectful of all contributors.

## How to Contribute

### Reporting Bugs

1. Check if the bug has already been reported in [Issues](https://github.com/yourusername/brightpath/issues)
2. If not, create a new issue with:
   - Clear, descriptive title
   - Steps to reproduce
   - Expected vs actual behavior
   - Screenshots if applicable
   - Environment details (OS, browser, version)

### Suggesting Features

1. Check existing [feature requests](https://github.com/yourusername/brightpath/issues?q=label%3Aenhancement)
2. Create a new issue with `enhancement` label
3. Describe the feature and its use case
4. Explain why it would be valuable to African schools

### Pull Requests

1. **Fork the repository**

   ```bash
   git clone https://github.com/yourusername/brightpath.git
   cd brightpath
   git remote add upstream https://github.com/original/brightpath.git
   ```

2. **Create a branch**

   ```bash
   git checkout -b feature/your-feature-name
   ```

3. **Make your changes**

   - Follow the code style guide below
   - Add tests for new features
   - Update documentation as needed

4. **Test your changes**

   ```bash
   npm test
   npm run test:e2e
   npm run lint
   ```

5. **Commit your changes**

   ```bash
   git add .
   git commit -m "feat: add amazing feature"
   ```

   Follow [Conventional Commits](https://www.conventionalcommits.org/):

   - `feat:` - New feature
   - `fix:` - Bug fix
   - `docs:` - Documentation changes
   - `style:` - Code style changes (formatting)
   - `refactor:` - Code refactoring
   - `test:` - Adding tests
   - `chore:` - Maintenance tasks

6. **Push and create PR**
   ```bash
   git push origin feature/your-feature-name
   ```
   Then create a Pull Request on GitHub.

## Code Style Guide

### TypeScript

- Use TypeScript for all new code
- Enable strict mode
- Provide proper type annotations
- Avoid `any` types

```typescript
// Good
interface Student {
  id: string;
  name: string;
  age: number;
}

function getStudent(id: string): Promise<Student | null> {
  // ...
}

// Bad
function getStudent(id: any): any {
  // ...
}
```

### React Components

- Use functional components with hooks
- Prefer named exports
- Keep components focused and small
- Use proper prop types

```typescript
// Good
interface StudentCardProps {
  student: Student;
  onSelect: (id: string) => void;
}

export function StudentCard({ student, onSelect }: StudentCardProps) {
  return (
    <Card onClick={() => onSelect(student.id)}>
      <h3>{student.name}</h3>
    </Card>
  );
}
```

### File Organization

- One component per file
- Group related files in folders
- Use index files for clean imports
- Follow naming conventions:
  - Components: PascalCase (`StudentCard.tsx`)
  - Hooks: camelCase with `use` prefix (`useStudent.ts`)
  - Utilities: camelCase (`formatDate.ts`)
  - Constants: UPPER_SNAKE_CASE (`MAX_STUDENTS`)

### Testing

- Write tests for all new features
- Aim for 80%+ coverage
- Use descriptive test names
- Follow AAA pattern (Arrange, Act, Assert)

```typescript
describe("StudentCard", () => {
  it("should call onSelect when clicked", () => {
    const onSelect = vi.fn();
    const student = { id: "123", name: "John" };

    render(<StudentCard student={student} onSelect={onSelect} />);
    fireEvent.click(screen.getByText("John"));

    expect(onSelect).toHaveBeenCalledWith("123");
  });
});
```

### Database Migrations

- One migration per logical change
- Use descriptive names with timestamp prefix
- Include rollback logic when possible
- Add comments for complex migrations
- Never modify existing migrations

```sql
-- 20250119000001_add_student_email.sql
-- Add email field to students table

ALTER TABLE students
ADD COLUMN email TEXT;

CREATE INDEX idx_students_email ON students(email);

COMMENT ON COLUMN students.email IS 'Student email address for communication';
```

## Development Workflow

### Setting Up Development Environment

1. Install dependencies

   ```bash
   npm install
   ```

2. Set up pre-commit hooks

   ```bash
   npx husky install
   ```

3. Copy environment variables

   ```bash
   cp .env.example .env.local
   ```

4. Run development server
   ```bash
   npm run dev
   ```

### Before Submitting PR

- [ ] Code follows style guidelines
- [ ] Tests added and passing
- [ ] Documentation updated
- [ ] No console.log statements
- [ ] No commented-out code
- [ ] Lint passes (`npm run lint`)
- [ ] Build succeeds (`npm run build`)

## African Context Guidelines

When contributing, keep in mind:

1. **Low Bandwidth** - Optimize for 2G/3G networks
2. **Mobile First** - Most users are on mobile devices
3. **Offline Support** - Critical features should work offline
4. **Local Languages** - Support African languages
5. **Payment Methods** - Mobile money > cards
6. **SMS Communication** - Preferred over email

## Getting Help

- Join our [Discord](https://discord.gg/brightpath)
- Check [Documentation](https://docs.brightpath.education)
- Ask in [Discussions](https://github.com/yourusername/brightpath/discussions)

## Recognition

Contributors will be:

- Listed in [CONTRIBUTORS.md](./CONTRIBUTORS.md)
- Mentioned in release notes
- Given credit in the application

Thank you for helping make education technology accessible in Africa! 🌍
