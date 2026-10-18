# Available Commands

## Development

| Command | Description |
|---------|-------------|
| `pnpm run dev` | Start development server (port 5173) |
| `pnpm run build` | Production build to `/dist` |
| `pnpm run preview` | Preview production build locally |

---

## Code Quality

| Command | Description |
|---------|-------------|
| `pnpm run lint` | Run ESLint on all files |
| `pnpm run lint:fix` | Auto-fix lint issues |
| `bash scripts/portal-typecheck-ratchet.sh` | Real portal + E2E TypeScript ratchet |
| `pnpm run format` | Format code with Prettier |

---

## Testing

| Command | Description |
|---------|-------------|
| `pnpm test` | Run unit tests (Vitest) |
| `pnpm run test:watch` | Run tests in watch mode |
| `pnpm run test:coverage` | Run tests with coverage |
| `pnpm run test:e2e` | Run E2E tests (Playwright) |
| `pnpm run test:e2e:ui` | Run E2E with UI |

---

## Database

| Command | Description |
|---------|-------------|
| `pnpm run db:push` | Push migrations to Supabase |
| `pnpm run db:seed` | Seed database with test data |
| `pnpm run db:reset` | Reset database |
| `pnpm run db:generate-types` | Generate TypeScript types |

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
| `pnpm run ci:lint` | CI lint check |
| `pnpm run ci:test` | CI test run |
| `pnpm run ci:build` | CI production build |

---

## Utilities

| Command | Description |
|---------|-------------|
| `pnpm run analyze` | Bundle size analysis |
| `pnpm run audit` | Security audit |
| `pnpm run clean` | Clean build artifacts |

---

## Quick Reference

```bash
# Full dev workflow
pnpm run lint && bash scripts/portal-typecheck-ratchet.sh && pnpm test && pnpm run build

# Quick check
pnpm run lint && bash scripts/portal-typecheck-ratchet.sh

# Fresh start
pnpm run clean && pnpm install && pnpm run dev
```
