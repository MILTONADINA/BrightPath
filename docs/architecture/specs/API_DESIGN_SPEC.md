# BrightPath: API Design Specification

> Standards for pagination, real-time, file uploads, versioning, and sync
> Date: 2026-03-20
> Status: Active — all new endpoints must follow
> Related: [SECURITY_SPEC.md](SECURITY_SPEC.md) | [NATIVE_APP_ARCHITECTURE.md](../NATIVE_APP_ARCHITECTURE.md)

---

## 1. Pagination Standard

### Default: Cursor-Based Pagination

All list endpoints MUST use cursor-based pagination. This is required because:
- Consistent performance on large datasets (indexed seek, not offset scan)
- No duplicate/skipped records when data changes between requests
- Works reliably for mobile sync (append-only cursor traversal)

### Request Format

```
GET /api/v1/students?limit=25&after=eyJpZCI6ImFiYzEyMyJ9&sort=created_at:desc
```

| Parameter | Type | Default | Max | Description |
|-----------|------|---------|-----|-------------|
| `limit` | integer | 25 | 100 | Items per page |
| `after` | string | — | — | Cursor for forward pagination (opaque base64) |
| `before` | string | — | — | Cursor for backward pagination |
| `sort` | string | `created_at:desc` | — | Field and direction |

### Response Format

```json
{
  "success": true,
  "data": [ ... ],
  "meta": {
    "has_more": true,
    "next_cursor": "eyJpZCI6ImRlZjQ1NiJ9",
    "prev_cursor": "eyJpZCI6ImFiYzEyMyJ9",
    "limit": 25,
    "timestamp": "2026-03-20T10:00:00Z"
  }
}
```

**No `total` count by default.** Use `has_more` boolean. If total count is needed (admin dashboards), use a separate `GET /api/v1/students/count` endpoint with a cached/estimated count.

### NestJS Implementation

```typescript
// Shared pagination DTO
export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 25, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => parseInt(value, 10))
  limit?: number = 25;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  after?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  before?: string;

  @ApiPropertyOptional({ example: 'created_at:desc' })
  @IsOptional()
  @Matches(/^[a-z_]+:(asc|desc)$/)
  sort?: string = 'created_at:desc';
}

// Service implementation
async findAll(query: PaginationQueryDto, tenantId: string) {
  const { limit, after, sort } = query;
  const [field, direction] = (sort || 'created_at:desc').split(':');

  const cursor = after ? JSON.parse(Buffer.from(after, 'base64').toString()) : null;
  const where: any = { tenant_id: tenantId };

  if (cursor) {
    where[field] = direction === 'desc' ? { lt: cursor.value } : { gt: cursor.value };
  }

  const items = await this.prisma.students.findMany({
    where,
    orderBy: { [field]: direction },
    take: limit + 1, // Fetch one extra to determine has_more
  });

  const hasMore = items.length > limit;
  const data = hasMore ? items.slice(0, limit) : items;
  const lastItem = data[data.length - 1];

  return {
    data,
    meta: {
      has_more: hasMore,
      next_cursor: lastItem
        ? Buffer.from(JSON.stringify({ value: lastItem[field], id: lastItem.id })).toString('base64')
        : null,
      limit,
    },
  };
}
```

### Exception: Offset Pagination

Use offset pagination ONLY for:
- Admin reports where page jumping is needed
- Small, static datasets (countries, grade levels, roles)

```
GET /api/v1/admin/audit-logs?page=5&limit=50
```

---

## 2. Real-Time Messaging Architecture

### Decision: Supabase Realtime + Database Persistence + FCM

```
Sender (any surface)
  │
  ├─► POST /api/v1/messages  ──► NestJS inserts to messages table
  │                                    │
  │                          ┌─────────┴──────────┐
  │                          │                     │
  │                  Supabase Realtime        Supabase Edge Function
  │                  (Postgres Changes)       or NestJS queue job
  │                          │                     │
  │                  Connected clients         FCM push to
  │                  see message instantly      offline devices
  │                          │                     │
  └──────────────────────────┴─────────────────────┘

Receiver (reconnecting after offline)
  │
  └─► GET /api/v1/messages?after=<last_message_cursor>
      Returns all missed messages since last sync
```

### Why This Architecture

- **Messages always go to the database first** — the database is the source of truth, not the WebSocket
- **Supabase Realtime notifies connected clients** — no custom WebSocket server needed
- **FCM handles offline devices** — messages queued for up to 28 days
- **On reconnect, client fetches missed messages via REST** — no reliance on WebSocket history
- **Idempotent by message UUID** — client deduplicates on display

### Message Schema

```sql
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id),
  sender_id UUID REFERENCES auth.users(id),
  content TEXT NOT NULL,
  content_type TEXT DEFAULT 'text', -- text, image, file, system
  attachment_url TEXT,
  status TEXT DEFAULT 'sent', -- sent, delivered, read
  client_message_id UUID UNIQUE, -- Client-generated UUID for deduplication
  tenant_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE message_read_receipts (
  conversation_id UUID REFERENCES conversations(id),
  user_id UUID REFERENCES auth.users(id),
  last_read_message_id UUID REFERENCES messages(id),
  read_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
```

### Read Receipts

Batch-read, not per-message:

```typescript
// Client sends: PATCH /api/v1/conversations/:id/read
// Body: { last_read_message_id: "uuid" }
// Server upserts message_read_receipts for this user + conversation
// Realtime broadcasts read receipt to conversation participants
```

### Flutter Integration

```dart
// Listen for new messages via Supabase Realtime
final channel = supabase.channel('messages:$conversationId')
  .onPostgresChanges(
    event: PostgresChangeEvent.insert,
    schema: 'public',
    table: 'messages',
    filter: PostgresChangeFilter(
      type: PostgresChangeFilterType.eq,
      column: 'conversation_id',
      value: conversationId,
    ),
    callback: (payload) {
      final message = Message.fromJson(payload.newRecord);
      ref.read(messagesProvider(conversationId).notifier).addMessage(message);
    },
  )
  .subscribe();

// On reconnect: fetch missed messages via REST
final missed = await api.getMessages(
  conversationId: conversationId,
  after: lastMessageCursor,
);
```

---

## 3. File Upload Architecture

### Pattern: Presigned URL via Supabase Storage

```
Client                    NestJS Backend              Supabase Storage
  │                            │                            │
  ├─ POST /files/upload-url ──►│                            │
  │  { filename, mimeType,     │── createSignedUploadUrl ──►│
  │    fileSize, category }    │◄── signedUrl ──────────────│
  │◄── { uploadUrl, path } ────│                            │
  │                            │                            │
  ├─ PUT uploadUrl ────────────┼───────────────────────────►│
  │  (file bytes directly      │                            │── store file
  │   to Supabase Storage)     │                            │
  │                            │                            │
  ├─ POST /files/confirm ─────►│                            │
  │  { path, category }        │── verify file exists ─────►│
  │                            │── store metadata in DB     │
  │◄── { file record } ────────│                            │
```

### Validation Rules

| Category | Max Size | Allowed Types |
|----------|----------|--------------|
| Avatar/profile photo | 5 MB | image/jpeg, image/png, image/webp |
| Document | 25 MB | application/pdf, image/jpeg, image/png |
| Assignment submission | 50 MB | application/pdf, image/*, application/msword, application/vnd.openxmlformats* |
| Chat attachment | 10 MB | image/jpeg, image/png, image/webp, application/pdf |

### Storage Path Convention

```
{tenant_id}/{category}/{year}/{uuid}.{ext}

Examples:
  abc123/avatars/2026/550e8400-e29b-41d4-a716-446655440000.jpg
  abc123/documents/2026/660e8400-e29b-41d4-a716-446655440001.pdf
  abc123/assignments/2026/770e8400-e29b-41d4-a716-446655440002.pdf
```

### Resumable Uploads (Files > 6MB)

Use Supabase Storage TUS protocol for files > 6MB:

```dart
// Flutter
import 'package:supabase_flutter/supabase_flutter.dart';

final response = await supabase.storage.from('school-files').uploadBinary(
  path,
  fileBytes,
  retryAttempts: 3,
  // Files > 6MB automatically use TUS resumable upload
);
```

### Thumbnail Generation

Use Supabase image transformations (on-the-fly, cached):

```
// Request a 200px thumbnail
GET /storage/v1/render/image/public/school-files/{path}?width=200&height=200&resize=cover
```

---

## 4. Delta Sync Protocol

### How Sync Works Between Backend and Flutter

```
App startup (or reconnect)
  │
  ├─► For each entity type (students, attendance, grades, messages):
  │     GET /api/v1/sync/{entity}?since={last_sync_timestamp}&limit=200
  │     │
  │     ├─ Response: { data: [...changed_records], has_more, next_cursor, server_time }
  │     │
  │     ├─ Upsert each record into local SQLite (Drift)
  │     ├─ Handle soft deletes (deleted_at != null → remove locally)
  │     ├─ If has_more: continue paginating with cursor
  │     └─ Store server_time as new last_sync_timestamp
  │
  └─► Process outbound queue (pending local mutations):
        For each queued operation (ordered by timestamp):
          POST/PATCH/DELETE /api/v1/sync/record/{entity}/{id}
          │
          ├─ 200: Success → remove from queue
          ├─ 409: Conflict → apply conflict resolution strategy
          ├─ 4xx: Client error → mark as failed (no retry)
          └─ 5xx: Server error → retry with backoff (max 5)
```

### Sync Order (Dependency-Aware)

Sync entities in this order to satisfy foreign key dependencies:

```
1. tenants, organizations, schools  (rarely change)
2. academic_years, terms, grade_levels
3. classes, courses, subjects
4. students, staff
5. attendance_records, attendance_entries
6. grades, assessments
7. messages, conversations
8. invoices, payments
```

### Queue Limits

| Constraint | Value | Rationale |
|-----------|-------|-----------|
| Max queue size | 500 operations | Prevent unbounded growth during long offline |
| Batch size | 20 operations per sync cycle | Don't overwhelm backend |
| Retry limit | 5 per operation | Exponential backoff: 2s, 4s, 8s, 16s, 32s |
| Stale data threshold | 7 days | Warn user; recommend full re-sync |
| Force re-sync threshold | 30 days | Clear local DB; full fresh download |
| Max offline period | 90 days | After this, require re-authentication |

### Conflict Resolution by Entity

| Entity | Strategy | Rationale |
|--------|----------|-----------|
| attendance_entries | Last-write-wins | Single teacher per class; idempotent |
| grades | Server-wins | Grades require authority chain |
| student_profiles | Manual (show both) | Multiple editors possible |
| messages | Append-only (no conflict) | Each message has unique UUID |
| invoices | Server-wins | Financial data — server is ledger |
| class_assignments | Server-wins | Admin-managed |
| user_preferences | Client-wins | User's own settings |

---

## 5. API Versioning

### URI Prefix Versioning

```typescript
// backend/src/main.ts
app.enableVersioning({
  type: VersioningType.URI,
  defaultVersion: '1',
  prefix: 'api/v',
});
```

All endpoints become: `/api/v1/students`, `/api/v1/attendance/records`, etc.

### Deprecation Policy

| Rule | Specification |
|------|--------------|
| Minimum support window | 6 months after deprecation announcement |
| Deprecation header | `Sunset: Sat, 20 Sep 2026 00:00:00 GMT` + `Deprecation: true` |
| Breaking change definition | Removing endpoint, removing field, changing field type, changing required/optional |
| Non-breaking changes | Adding optional fields, adding new endpoints, adding enum values |
| Version bump trigger | Any breaking change → new version (`/api/v2/`) |

---

## 6. Forced App Update

### Backend Endpoint

```typescript
@Controller('app')
export class AppVersionController {
  @Get('version-check')
  @Public() // No auth — app may be too old to authenticate
  async checkVersion(
    @Headers('x-app-version') version: string,
    @Headers('x-app-platform') platform: 'android' | 'ios' | 'windows' | 'macos',
  ) {
    const config = await this.prisma.app_version_config.findUnique({
      where: { platform },
    });

    return {
      latest_version: config.latest_version,
      minimum_version: config.minimum_version,
      force_update: semver.lt(version, config.minimum_version),
      recommended_update: semver.lt(version, config.latest_version),
      update_url: config.store_url,
      changelog: config.changelog,
    };
  }
}
```

### Database Table

```sql
CREATE TABLE app_version_config (
  platform TEXT PRIMARY KEY CHECK (platform IN ('android', 'ios', 'windows', 'macos')),
  minimum_version TEXT NOT NULL,
  latest_version TEXT NOT NULL,
  store_url TEXT NOT NULL,
  changelog TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

### Flutter Client

```dart
// Check on every app cold start, before auth
class VersionGate extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final versionCheck = ref.watch(versionCheckProvider);

    return versionCheck.when(
      loading: () => SplashScreen(),
      error: (_, __) => MyApp(), // Can't check — allow (graceful degradation)
      data: (check) {
        if (check.forceUpdate) {
          return ForceUpdateScreen(updateUrl: check.updateUrl);
          // Full screen, no back button, no dismiss
        }
        if (check.recommendedUpdate) {
          // Show dismissible dialog once per session
          WidgetsBinding.instance.addPostFrameCallback((_) {
            showUpdateRecommendationDialog(context, check);
          });
        }
        return MyApp();
      },
    );
  }
}
```

---

## 7. OpenAPI Generation Pipeline

### NestJS → OpenAPI Spec → Dart Client

```
Step 1: NestJS exports spec
  npm run swagger:export → openapi.json committed to repo

Step 2: CI validates spec freshness
  Generate spec → diff with committed → fail if different

Step 3: Generate Dart client
  openapi-generator-cli generate \
    -i openapi.json \
    -g dart-dio \
    -o packages/dart-sdk/lib/generated/ \
    --additional-properties=pubName=brightpath_api

Step 4: Format + test
  cd packages/dart-sdk && dart format . && dart test

Step 5: PR with regenerated client
  Automated PR if spec changed
```

### Generator: `dart-dio`

Use `dart-dio` from openapi-generator. It generates:
- Dio-based HTTP client
- Type-safe model classes
- Serialization via `built_value` or `json_serializable`
- Enum support
- Date/DateTime handling

### Custom Auth Interceptor

The generated client uses Dio interceptors. Configure auth:

```dart
final api = BrightpathApi(
  dio: Dio()
    ..interceptors.add(AuthInterceptor(ref.read(authServiceProvider)))
    ..interceptors.add(SurfaceInterceptor('app-${Platform.operatingSystem}')),
  basePathOverride: AppConfig.apiBaseUrl,
);
```
