# Onboarding for New Developers

## Welcome!

This guide will help you get started with BrightPath development.

## Prerequisites

- Node.js 20+ and npm 9+
- Git
- Code editor (VS Code recommended)
- Supabase account (for backend)

## Quick Start

1. **Clone Repository**
   ```bash
   git clone https://github.com/your-org/brightpath.git
   cd brightpath
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Setup Environment**
   ```bash
   cp env.example.txt .env
   # Edit .env with your Supabase credentials
   ```

4. **Start Development**
   ```bash
   npm run dev
   ```

## Key Concepts

### Multi-Tenancy
- Every table has `tenant_id`
- RLS policies enforce isolation
- All queries filtered by tenant

### Offline Support
- PWA with service workers
- IndexedDB for local storage
- Mutation queue for offline operations

### State Management
- React Query for server state
- Context API for global state
- Local storage for persistence

## Code Style

- **TypeScript Strict Mode** - Always
- **Functional Components** - Use hooks
- **Custom Hooks** - Extract reusable logic
- **Small Components** - Keep focused

See [CONTRIBUTING.md](../CONTRIBUTING.md) for detailed guidelines.

## Testing

- Write tests for new features
- Run tests: `npm run test`
- E2E tests: `npm run test:e2e`

## Common Tasks

### Adding a New Feature
1. Create component in `src/components/`
2. Create hook in `src/hooks/` (if needed)
3. Add route in `src/routes/`
4. Write tests
5. Update documentation

### Database Changes
1. Create migration SQL files
2. Apply migration via Supabase Dashboard or CLI
3. Update types as needed

## Resources

- [ARCHITECTURE.md](../ARCHITECTURE.md) - System architecture
- [LOCAL-SETUP.md](LOCAL-SETUP.md) - Development setup
- [TESTING.md](TESTING.md) - Testing guide
- [CONTRIBUTING.md](../CONTRIBUTING.md) - Contribution guidelines

For complete documentation, see [README.md](../README.md) or [docs/README.md](../README.md).

## Getting Help

- **Documentation** - Check relevant .md files
- **Code Comments** - Read inline documentation
- **Team** - Ask team members
- **Issues** - Check GitHub issues

Welcome to the team! 🚀

