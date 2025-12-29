# Docker Quick Start Guide

## ✅ Services Running

Your Docker containers are now active:

1. **Redis** - Port 6379
   - Caching, sessions, queue backend
   - Password: `dev_redis_password`

2. **Meilisearch** - Port 7700
   - Full-text search engine
   - Master Key: `dev_master_key_min_16_chars`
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

Your backend `.env` should have:

```env
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=dev_redis_password

MEILISEARCH_HOST=http://localhost:7700
MEILISEARCH_API_KEY=dev_master_key_min_16_chars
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
