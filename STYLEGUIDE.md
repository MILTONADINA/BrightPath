# Code Style Guide

Code style and conventions for BrightPath / SchoolHub Africa.

## General Principles

- **Clarity over Cleverness** - Write code that is easy to understand
- **Consistency** - Follow existing patterns and conventions
- **Type Safety** - Use TypeScript strict mode, avoid `any`
- **Small Functions** - Keep functions focused and small
- **Meaningful Names** - Use descriptive variable and function names

## TypeScript

### Type Definitions

```typescript
// ✅ Good - Explicit types
interface Student {
  id: string;
  name: string;
  email: string;
  tenant_id: string;
}

// ❌ Bad - Using any
function getStudent(id: any): any {
  // ...
}
```

### Avoid `any`

```typescript
// ✅ Good - Use specific types
function processData(data: Student[]): void {
  // ...
}

// ❌ Bad - Using any
function processData(data: any): void {
  // ...
}
```

### Type Imports

```typescript
// ✅ Good - Use type imports
import type { Student } from '@/types';

// ✅ Good - Mixed imports
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types';
```

## React

### Component Structure

```typescript
// ✅ Good - Functional component with TypeScript
interface StudentCardProps {
  student: Student;
  onEdit?: (id: string) => void;
}

export function StudentCard({ student, onEdit }: StudentCardProps) {
  // Component logic
  return (
    <div>
      {/* JSX */}
    </div>
  );
}
```

### Hooks

```typescript
// ✅ Good - Custom hooks
export function useStudents() {
  return useQuery({
    queryKey: ['students'],
    queryFn: fetchStudents,
  });
}

// ✅ Good - Hooks at top level
function MyComponent() {
  const { data } = useStudents();
  const [isOpen, setIsOpen] = useState(false);

  // Early return after hooks
  if (!data) return <Loading />;

  return <div>...</div>;
}
```

### Props

```typescript
// ✅ Good - Destructured props with types
interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

export function Button({ label, onClick, variant = 'primary' }: ButtonProps) {
  // ...
}
```

## Naming Conventions

### Files and Directories

- **Components:** PascalCase (`StudentCard.tsx`)
- **Hooks:** camelCase with `use` prefix (`useStudents.ts`)
- **Utilities:** camelCase (`formatDate.ts`)
- **Types:** PascalCase (`Student.ts`)
- **Constants:** UPPER_SNAKE_CASE (`MAX_STUDENTS`)

### Variables and Functions

```typescript
// ✅ Good - Descriptive names
const studentList = getStudents();
const isAuthenticated = checkAuth();
function calculateTotalFees() { }

// ❌ Bad - Unclear names
const sl = getStudents();
const auth = checkAuth();
function calc() { }
```

### Components

```typescript
// ✅ Good - PascalCase, descriptive
export function StudentEnrollmentForm() { }
export function PaymentProcessingDialog() { }

// ❌ Bad - Unclear or generic
export function Form() { }
export function Dialog() { }
```

## Code Organization

### File Structure

```typescript
// 1. Imports (external first, then internal)
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Student } from '@/types';

// 2. Types/Interfaces
interface Props {
  // ...
}

// 3. Component
export function Component({ }: Props) {
  // 4. Hooks
  const { data } = useQuery();
  const [state, setState] = useState();

  // 5. Event handlers
  const handleClick = () => { };

  // 6. Effects
  useEffect(() => { }, []);

  // 7. Early returns
  if (!data) return null;

  // 8. Render
  return <div>...</div>;
}
```

### Imports Order

1. React and React-related
2. Third-party libraries
3. Internal utilities
4. Types
5. Relative imports

## Formatting

### Indentation

- Use 2 spaces (not tabs)
- Consistent indentation throughout

### Line Length

- Maximum 100 characters per line
- Break long lines for readability

### Semicolons

- Use semicolons consistently
- ESLint will enforce this

### Quotes

- Use single quotes for strings
- Use double quotes for JSX attributes

```typescript
// ✅ Good
const message = 'Hello';
<div className="container">Content</div>

// ❌ Bad
const message = "Hello";
<div className='container'>Content</div>
```

## Comments

### When to Comment

- **Complex Logic** - Explain why, not what
- **Business Rules** - Document domain-specific logic
- **Workarounds** - Explain temporary solutions
- **Public APIs** - Document function signatures

### Comment Style

```typescript
// ✅ Good - Explains why
// Calculate total including late fees (10% after due date)
const total = amount + (isLate ? amount * 0.1 : 0);

// ❌ Bad - States the obvious
// Add late fee if late
const total = amount + (isLate ? amount * 0.1 : 0);
```

## Error Handling

### Try-Catch

```typescript
// ✅ Good - Specific error handling
try {
  await processPayment();
} catch (error) {
  if (error instanceof PaymentError) {
    toast.error(error.message);
  } else {
    toast.error('An unexpected error occurred');
    console.error(error);
  }
}
```

### Error Messages

```typescript
// ✅ Good - User-friendly messages
throw new Error('Payment processing failed. Please try again.');

// ❌ Bad - Technical error messages
throw new Error('Error 500: Internal server error');
```

## Testing

### Test Structure

```typescript
describe('StudentCard', () => {
  it('should display student name', () => {
    // Arrange
    const student = { id: '1', name: 'John Doe' };

    // Act
    render(<StudentCard student={student} />);

    // Assert
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });
});
```

### Test Naming

```typescript
// ✅ Good - Descriptive test names
it('should display error when payment fails', () => { });
it('should filter students by class', () => { });

// ❌ Bad - Vague test names
it('works', () => { });
it('test1', () => { });
```

## Accessibility

### Semantic HTML

```typescript
// ✅ Good - Semantic elements
<main>
  <section>
    <h2>Students</h2>
    <article>...</article>
  </section>
</main>

// ❌ Bad - Div soup
<div>
  <div>
    <div>Students</div>
    <div>...</div>
  </div>
</div>
```

### ARIA Labels

```typescript
// ✅ Good - Accessible buttons
<button aria-label="Close dialog">
  <XIcon />
</button>

// ✅ Good - Form labels
<label htmlFor="email">Email</label>
<input id="email" type="email" />
```

## Performance

### Code Splitting

```typescript
// ✅ Good - Lazy load routes
const Dashboard = lazy(() => import('./pages/Dashboard'));

// ❌ Bad - Import everything
import Dashboard from './pages/Dashboard';
```

### Memoization

```typescript
// ✅ Good - Memoize expensive computations
const expensiveValue = useMemo(() => {
  return computeExpensiveValue(data);
}, [data]);

// ✅ Good - Memoize callbacks
const handleClick = useCallback(() => {
  // ...
}, [dependencies]);
```

## Security

### Input Validation

```typescript
// ✅ Good - Validate with Zod
const schema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
});

const result = schema.parse(input);

// ❌ Bad - No validation
const email = input.email;
```

### Secrets

```typescript
// ✅ Good - Use environment variables
const apiKey = import.meta.env.VITE_API_KEY;

// ❌ Bad - Hardcoded secrets
const apiKey = 'sk_live_1234567890';
```

## Additional Resources

- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [React Best Practices](https://react.dev/learn)
- [ESLint Rules](https://eslint.org/docs/rules/)
- [Accessibility Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)

---

**Questions?** See [FAQ.md](FAQ.md) or open an issue on GitHub.

