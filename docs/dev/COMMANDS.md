# Available Commands

## Development

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server (port 5173) |
| `npm run build` | Production build to `/dist` |
| `npm run preview` | Preview production build locally |

---

## Code Quality

| Command | Description |
|---------|-------------|
| `npm run lint` | Run ESLint on all files |
| `npm run lint:fix` | Auto-fix lint issues |
| `npm run typecheck` | TypeScript type checking |
| `npm run format` | Format code with Prettier |

---

## Testing

| Command | Description |
|---------|-------------|
| `npm test` | Run unit tests (Vitest) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage |
| `npm run test:e2e` | Run E2E tests (Playwright) |
| `npm run test:e2e:ui` | Run E2E with UI |

---

## Database

| Command | Description |
|---------|-------------|
| `npm run db:push` | Push migrations to Supabase |
| `npm run db:seed` | Seed database with test data |
| `npm run db:reset` | Reset database |
| `npm run db:generate-types` | Generate TypeScript types |

---

## Docker

| Command | Description |
|---------|-------------|
| `docker compose up` | Start local stack |
| `docker compose down` | Stop local stack |
| `docker compose build` | Build images |

---

## CI/CD

| Command | Description |
|---------|-------------|
| `npm run ci:lint` | CI lint check |
| `npm run ci:test` | CI test run |
| `npm run ci:build` | CI production build |

---

## Utilities

| Command | Description |
|---------|-------------|
| `npm run analyze` | Bundle size analysis |
| `npm run audit` | Security audit |
| `npm run clean` | Clean build artifacts |

---

## Quick Reference

```bash
# Full dev workflow
npm run lint && npm run typecheck && npm test && npm run build

# Quick check
npm run lint && npm run typecheck

# Fresh start
npm run clean && npm install && npm run dev
```
