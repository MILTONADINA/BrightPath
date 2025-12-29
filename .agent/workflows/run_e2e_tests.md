---
description: How to run the full E2E test suite in the "Dual-Architecture" environment.
---

# How to Run E2E Tests

Because the application uses a "Dual-Architecture" (Direct Supabase Frontend + Mock Integration Backend), running the full E2E suite requires **three separate processes** running in parallel.

## 0. Ensure Database Migrations Are Applied (One-Time)
Before running tests, ensure all Supabase migrations have been applied:

```powershell
# Push migrations to Supabase (requires Supabase CLI)
npx supabase db push
```
*   **Verify:** Check that tables like `plan_definitions`, `class_sections`, `error_logs` exist.

## 1. Start Infrastructure Services (Terminal 1)
// turbo
Start Redis (and optional Meilisearch) using Docker. This is required for `redis-integration.spec.ts` and general session handling.

```powershell
docker compose up -d redis
```
*   **Verify:** Check `docker ps` to see `brightpath-redis` running on port 6379.

## 2. Start the Mock Backend (Terminal 2)
The E2E tests for Calendar, Search, and Exports rely on the `unified-server.ts` to mock external API integrations.

```powershell
# Ensure you are in the root directory
npx tsx server/unified-server.ts
```
*   **Port:** Runs on **3001** (as configured in `.env` and `unified-server.ts`).
*   **Verify:** You should see "🚀 Unified API Server ready at: http://localhost:3001".

## 3. Run the Tests (Terminal 3)
Playwright will automatically start the Frontend (Vite) on port 8080, but it *expects* the Backend (Step 2) and Infrastructure (Step 1) to be ready.

```powershell
npm run test:e2e
```
*   **Frontend:** Auto-starts on **8080**.
*   **Headless:** defaults to headless. Use `--ui` to see the browser.

---

## Troubleshooting

*   **EADDRINUSE:** If Terminal 2 fails with "Address in use", use `netstat -ano | findstr :3001` and `taskkill /PID <PID> /F` to clear the port.
*   **Database Connection:** Ensure your `.env.local` has valid Supabase credentials (`VITE_SUPABASE_URL`, etc.). E2E tests hit the *real* Supabase instance defined there.
*   **Schema Errors (404/400 on tables):** Run `npx supabase db push` to apply pending migrations.
*   **Unique Constraint Violations (409):** Tests with hardcoded org names may fail on re-run. Consider running cleanup SQL or using fresh database.
