# Frontend Architecture

## Technology Stack

| Technology   | Purpose           |
| ------------ | ----------------- |
| React 18     | UI Framework      |
| TypeScript   | Type Safety       |
| Vite         | Build Tool        |
| TailwindCSS  | Styling           |
| shadcn/ui    | Component Library |
| React Query  | Data Fetching     |
| React Router | Navigation        |
| Zustand      | State Management  |

## Directory Structure

```
src/
├── components/         # Reusable UI components
│   ├── ui/            # shadcn/ui primitives
│   ├── layout/        # Layout components
│   ├── forms/         # Form components
│   └── dashboard/     # Dashboard widgets
├── pages/             # Route pages
├── hooks/             # Custom React hooks
├── lib/               # Utilities and helpers
├── contexts/          # React contexts
├── services/          # API service layer
├── types/             # TypeScript definitions
└── tests/             # Test files
```

## Component Architecture

### Design System

- Based on shadcn/ui components
- Consistent theming via CSS variables
- Dark/light mode support
- Responsive breakpoints

### State Management

- **Server State**: React Query for API data
- **Client State**: Zustand for UI state
- **Form State**: React Hook Form

### Data Fetching Pattern

```typescript
// Custom hook pattern
const useStudents = (filters: StudentFilters) => {
  return useQuery({
    queryKey: ["students", filters],
    queryFn: () => studentService.list(filters),
  });
};
```

## Key Features

1. **Role-Based UI** - Components render based on user role
2. **Offline Support** - Service worker + IndexedDB caching
3. **Real-time Updates** - Supabase subscriptions
4. **Optimistic Updates** - Immediate UI feedback
5. **Form Validation** - Zod schema validation

## Performance Optimizations

- Code splitting via React.lazy
- Image optimization
- Memoization with useMemo/useCallback
- Virtual scrolling for large lists
- Service worker caching
