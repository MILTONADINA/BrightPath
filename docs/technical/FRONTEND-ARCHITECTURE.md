# Frontend Architecture

## Technology Stack

- **React 18.3** - UI framework with hooks
- **TypeScript 5.8** - Type safety (strict mode)
- **Vite 5.4** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Component library
- **React Query** - Server state management
- **React Router v6** - Client-side routing
- **Zod** - Schema validation

## Directory Structure

```
src/
├── components/        # React components
│   ├── ui/           # Base UI components (shadcn)
│   ├── students/     # Student management
│   ├── staff/        # Staff management
│   ├── fees/         # Payment/fees
│   └── ...
├── hooks/            # Custom React hooks
│   ├── useAuth.ts
│   ├── useStudents.ts
│   ├── useOfflineQuery.ts
│   └── ...
├── lib/              # Utility libraries
│   ├── supabase-query.ts
│   ├── rbac.ts
│   ├── offlineMode.ts
│   └── ...
├── contexts/         # React contexts
│   └── AuthContext.tsx
├── pages/            # Route pages
├── routes/           # Route definitions
├── types/            # TypeScript types
└── tests/            # Test files
```

## State Management

### Server State (React Query)
- Caching, refetching, optimistic updates
- Automatic background sync
- Stale-while-revalidate pattern

### Global Client State (Context)
- Authentication state
- Theme preferences
- Tenant context

### Persistent State (Local Storage)
- User preferences
- Offline data (IndexedDB)
- Secure storage for sensitive data

## Component Patterns

### Container/Presenter Pattern
- Container components handle logic
- Presenter components handle UI
- Custom hooks for reusable logic

### Composition Pattern
- Small, focused components
- Component composition over inheritance
- Props drilling minimized with Context

## Performance Optimizations

1. **Code Splitting** - Lazy load routes
2. **Memoization** - React.memo, useMemo, useCallback
3. **Virtual Scrolling** - For large lists
4. **Image Optimization** - Lazy loading, responsive images
5. **Bundle Optimization** - Tree shaking, minification

For offline functionality, see [OFFLINE-PWA.md](OFFLINE-PWA.md).

