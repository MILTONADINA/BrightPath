# Development Setup Guide for Cursor/VS Code

This guide will help you set up the project for local development in Cursor or VS Code with full offline support.

## Prerequisites

- **Node.js 18+** (20+ recommended)
- **Git**
- **Cursor or VS Code**

## Quick Setup (5 minutes)

### 1. Clone and Install

```bash
# Clone the repository
git clone <your-repo-url>
cd <project-directory>

# Install dependencies
npm install
```

### 2. Start Development Server

```bash
npm run dev
```

The app will be available at `http://localhost:8080`

### 3. Open in Browser

Navigate to `http://localhost:8080` and let the page load completely. This first load will:
- Register the service worker
- Cache all static assets
- Set up offline storage
- Configure IndexedDB for local data

✅ **You're now ready for offline development!**

## Offline Development

### How It Works

After the initial setup, the app will work offline:

1. **Service Worker** caches all static assets (JS, CSS, images)
2. **IndexedDB** stores data locally
3. **LocalStorage** (encrypted) keeps user session
4. **Offline Queue** stores operations to sync when back online

### Testing Offline Mode

1. Open DevTools (F12)
2. Go to **Network** tab
3. Check **Offline** checkbox
4. Refresh the page - it should still work!

### Offline Features

| Feature | Offline Support |
|---------|----------------|
| UI/Navigation | ✅ Full support |
| Authentication | ✅ Session persists |
| View data | ✅ Cached locally |
| Create/Edit data | ⚠️ Queued for sync |
| File uploads | ❌ Requires connection |
| Real-time updates | ❌ Requires connection |

## VS Code/Cursor Setup

### Recommended Extensions

The project includes `.vscode/extensions.json` with recommended extensions:

- **ESLint** - Code linting
- **Prettier** - Code formatting
- **Tailwind CSS IntelliSense** - Tailwind autocomplete
- **Pretty TypeScript Errors** - Better error messages
- **Path Intellisense** - Auto-complete file paths
- **Code Spell Checker** - Catch typos

Install all recommended extensions when prompted, or run:
```
Extensions: Show Recommended Extensions
```

### Auto-configured Settings

The project includes `.vscode/settings.json` with:
- Auto-format on save
- ESLint auto-fix on save
- Tailwind CSS IntelliSense for styled components
- TypeScript path aliases (`@/` → `src/`)

### Cursor AI Configuration

The `.cursorrules` file configures Cursor AI to:
- Understand the project structure
- Follow design system conventions
- Use proper TypeScript patterns
- Handle offline scenarios
- Never edit auto-generated files

## Environment Variables

The `.env` file is auto-configured and includes:

```bash
VITE_SUPABASE_URL=https://[project-id].supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=[key]
VITE_SUPABASE_PROJECT_ID=[id]
```

⚠️ **DO NOT EDIT** `.env` manually - it's auto-managed by Lovable Cloud.

### Offline Mode for .env

If the `.env` file is missing or invalid, the app will:
1. Log a warning
2. Use dummy values
3. Run in full offline mode
4. Show offline indicator in UI

## Development Workflow

### 1. Normal Development (Online)

```bash
# Start dev server
npm run dev

# In another terminal
npm run lint        # Check for errors
npm run test        # Run unit tests
```

### 2. Offline Development

```bash
# Start dev server (must be done online first)
npm run dev

# Now you can disconnect from internet
# The app will continue to work!
```

### 3. Before Committing

```bash
# Run linter
npm run lint

# Run tests
npm run test

# Build to check for errors
npm run build
```

## Common Tasks

### View Service Worker Status

1. Open DevTools (F12)
2. Go to **Application** > **Service Workers**
3. Check status: should show "activated and running"

### Clear Cache

If you need to clear cached data:

```javascript
// In browser console
caches.keys().then(keys => keys.forEach(key => caches.delete(key)))
```

Then refresh the page.

### Reset Offline Queue

```javascript
// In browser console
indexedDB.deleteDatabase('school-ms-db')
```

### View Stored Data

1. Open DevTools (F12)
2. Go to **Application** > **Storage**
   - **Local Storage**: Encrypted session/config
   - **IndexedDB**: Offline queue
   - **Cache Storage**: Static assets

## Troubleshooting

### Problem: "Failed to fetch dynamically imported module"

**Solution**: This happens after deployments. The app will:
1. Automatically reload the page once
2. Retry with exponential backoff
3. Eventually show an error

If persistent:
```javascript
// Clear cache and reload
caches.keys().then(keys => keys.forEach(key => caches.delete(key)))
location.reload()
```

### Problem: Service worker not registering

**Causes**:
- Not using HTTPS (required for service workers)
- Browser privacy mode
- Browser doesn't support service workers

**Solution**:
- Localhost uses HTTP - this is fine for development
- Try a different browser (Chrome/Edge recommended)

### Problem: Changes not appearing

**Causes**:
- Old service worker still active
- Cached version served

**Solutions**:

1. **Hard refresh**: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)

2. **Unregister service worker**:
   ```javascript
   navigator.serviceWorker.getRegistrations()
     .then(regs => regs.forEach(reg => reg.unregister()))
   ```

3. **Clear all data**:
   - DevTools > Application > Clear storage > Clear site data

### Problem: TypeScript errors in IDE

**Solution**:
```bash
# Restart TypeScript server in VS Code
Cmd+Shift+P (or Ctrl+Shift+P) > TypeScript: Restart TS Server
```

### Problem: Module not found errors

**Solution**:
```bash
# Delete and reinstall
rm -rf node_modules
npm install
```

### Problem: Port 8080 already in use

**Solution**:
```bash
# Find and kill process using port 8080
# On Mac/Linux:
lsof -ti:8080 | xargs kill -9

# On Windows:
netstat -ano | findstr :8080
taskkill /PID <PID> /F

# Or use a different port
npm run dev -- --port 3000
```

## Project Structure

```
.
├── src/
│   ├── components/        # React components
│   │   ├── ui/           # shadcn/ui components
│   │   ├── layout/       # Layout components
│   │   ├── auth/         # Auth components
│   │   └── pwa/          # PWA components (offline)
│   ├── hooks/            # Custom hooks (useOfflineSync)
│   ├── lib/              # Utilities
│   │   ├── offlineMode.ts   # NEW: Offline handling
│   │   └── secure-storage.ts # Encrypted storage
│   ├── pages/            # Route pages
│   └── integrations/     # Supabase client
├── public/
│   ├── sw.js             # Service worker
│   └── manifest.json     # PWA manifest
├── .vscode/              # VS Code config
│   ├── settings.json     # Editor settings
│   └── extensions.json   # Recommended extensions
├── .cursorrules          # Cursor AI rules
└── .env                  # Auto-generated config
```

## Advanced Features

### Custom Offline Handling

Use the `offlineMode` utilities in your code:

```typescript
import { withOfflineHandling, isOffline } from '@/lib/offlineMode';

// Wrap Supabase calls
const data = await withOfflineHandling(
  () => supabase.from('table').select(),
  [] // Fallback value
);

// Check offline status
if (isOffline()) {
  // Show offline UI
}
```

### Lazy Loading with Retry

Use `lazyWithRetry` for code splitting:

```typescript
import { lazyWithRetry } from '@/utils/lazyWithRetry';

const Dashboard = lazyWithRetry(
  () => import('./Dashboard'),
  'Dashboard'
);
```

This automatically handles chunk loading failures.

## Performance Tips

### Development
- Keep DevTools open to disable cache
- Use React DevTools to debug components
- Use Network tab to monitor requests

### Production
- Service worker caches everything
- First load: ~2-3s (downloads all assets)
- Subsequent loads: <500ms (from cache)
- Offline loads: <200ms (instant)

## Getting Help

If you're stuck:

1. Check console for errors (F12 > Console)
2. Check network requests (F12 > Network)
3. Check service worker status (F12 > Application)
4. Review logs in terminal where `npm run dev` is running
5. Clear all cache and try again

## Next Steps

- Read [README.md](./README.md) for project overview
- Check [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for system design
- Review [docs/DECISIONS.md](./docs/DECISIONS.md) for technical decisions

Happy coding! 🚀
