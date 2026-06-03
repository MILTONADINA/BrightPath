# GraphQL Server for E2E Tests

## Quick Start

```bash
cd server
npm install
npm start
```

Server will start at: http://localhost:3000/graphql

## What This Provides

- GraphQL API endpoint at `/graphql`
- GraphQL Playground for testing
- Student queries and mutations
- Staff queries
- Search functionality

## Environment Variables

Set these in `.env.local`:

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

## For E2E Tests

Set in your environment or `.env`:

```
BACKEND_URL=http://localhost:3000
# OR
GRAPHQL_URL=http://localhost:3000/graphql
```

This will enable all GraphQL E2E tests to run.
