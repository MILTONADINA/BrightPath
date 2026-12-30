# Docker Quick Start Guide

> Historical session notes, not current deployment instructions. The root
> image build fails at its dependency-install step. Use the approved
> [self-host entry point](../../deploy/selfhost/README.md) and
> [runbook](../ops/SELFHOST_RUNBOOK.md). Commands below are retained as history,
> not a claim that any services are running.

## ✅ Services Running

Your Docker containers are now active:

1. **Redis** - Port 6379
   - Caching, sessions, queue backend
   - Password: `***REMOVED***`

2. **Meilisearch** - Port 7700
   - Full-text search engine
   - Master Key: `***REMOVED***`
   - Dashboard: http://localhost:7700

3. **Redis Commander** - Port 8081
   - Web UI for Redis management
   - Dashboard: http://localhost:8081

---

## Quick Commands

### Start Services
```bash
docker compose up -d
```

### Stop Services
```bash
docker compose down
```

### View Logs
```bash
docker compose logs -f
```

### Check Status
```bash
docker compose ps
```

### Restart Services
```bash
docker compose restart
```

---

## Access Points

- **Meilisearch Dashboard**: http://localhost:7700
- **Redis Commander**: http://localhost:8081
- **Backend API**: http://localhost:3000 (when running)
- **GraphQL Playground**: http://localhost:3000/graphql

---

## Environment Variables

docker-compose.yml has no default credentials and binds every port to 127.0.0.1. Before
`docker compose up`, export (or put in a mode-600 root `.env`) REDIS_PASSWORD, MEILISEARCH_MASTER_KEY and
GRAFANA_ADMIN_PASSWORD, for example `openssl rand -hex 24` for each.

Your backend `.env` should have (same values as above):

```env
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=<your REDIS_PASSWORD>

MEILISEARCH_HOST=http://localhost:7700
MEILISEARCH_API_KEY=<your MEILISEARCH_MASTER_KEY>
```

---

## Next Steps

1. ✅ Docker services running
2. Start backend: `cd backend && npm run start:dev`
3. Start frontend: `npm run dev`
4. Run tests: `npm run test:e2e`

---

## Troubleshooting

**Port conflicts?**
```bash
docker compose down
# Edit ports in docker-compose.yml if needed
docker compose up -d
```

**Reset data?**
```bash
docker compose down -v  # WARNING: Deletes all data
docker compose up -d
```
