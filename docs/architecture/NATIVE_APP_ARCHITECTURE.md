# BrightPath: Native App Architecture Decision Package

> Flutter Native App Technical Architecture
> Date: 2026-03-20
> Author: Architecture Lead
> Status: Active

---

## 1. Chosen Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **Framework** | Flutter 3.x | Cross-platform native: iOS, Android, Windows, macOS from one codebase |
| **Language** | Dart 3.x | Type-safe, null-safe, async/await, AOT compilation |
| **State Management** | Riverpod 2.x | Compile-safe, testable, no BuildContext dependency for providers |
| **HTTP Client** | Dio | Interceptors, retry, cancellation, form data — matches Axios patterns from web |
| **Local Database** | Drift (SQLite) | Type-safe SQLite ORM; compile-time query validation; migration support |
| **Secure Storage** | flutter_secure_storage | Keychain (iOS), Keystore (Android), DPAPI (Windows), Keychain (macOS) |
| **Auth** | supabase_flutter | Official Supabase SDK; handles JWT, refresh, OAuth providers |
| **Push Notifications** | Firebase Cloud Messaging + flutter_local_notifications | FCM for remote; local for offline sync alerts |
| **Background Sync** | workmanager | Cross-platform background task scheduling |
| **Network Detection** | connectivity_plus | Stream-based connectivity monitoring |
| **Navigation** | go_router | Declarative routing with deep linking support |
| **i18n** | flutter_localizations + intl | Built-in localization with ARB files |
| **Testing** | flutter_test + integration_test + mockito | Widget, unit, and integration testing |

---

## 2. App Shell Strategy

### Project Structure

```
apps/flutter/
├── pubspec.yaml
├── lib/
│   ├── main.dart                  # App entry point
│   ├── app.dart                   # MaterialApp + theme + routing
│   │
│   ├── core/                      # Cross-cutting concerns
│   │   ├── auth/                  # Supabase auth + token management
│   │   │   ├── auth_service.dart
│   │   │   ├── auth_provider.dart
│   │   │   └── secure_token_store.dart
│   │   ├── api/                   # HTTP client + interceptors
│   │   │   ├── api_client.dart    # Dio setup with JWT interceptor
│   │   │   └── api_interceptors.dart
│   │   ├── offline/               # Offline sync engine
│   │   │   ├── sync_service.dart
│   │   │   ├── sync_queue.dart
│   │   │   ├── conflict_resolver.dart
│   │   │   └── connectivity_monitor.dart
│   │   ├── database/              # Drift database definition
│   │   │   ├── app_database.dart
│   │   │   ├── app_database.g.dart  # Generated
│   │   │   └── daos/              # Data access objects per entity
│   │   ├── theme/                 # Material 3 theme from shared tokens
│   │   │   └── brightpath_theme.dart
│   │   └── di/                    # Dependency injection (Riverpod providers)
│   │       └── providers.dart
│   │
│   ├── features/                  # Feature modules (screen groups)
│   │   ├── attendance/
│   │   │   ├── screens/
│   │   │   ├── widgets/
│   │   │   ├── providers/
│   │   │   └── models/
│   │   ├── grades/
│   │   ├── messaging/
│   │   ├── timetable/
│   │   ├── notifications/
│   │   ├── student_home/
│   │   ├── parent_home/
│   │   ├── teacher_home/
│   │   └── approvals/
│   │
│   └── shared/                    # Shared widgets and utilities
│       ├── widgets/               # Reusable UI (cards, lists, indicators)
│       ├── extensions/            # Dart extensions
│       └── utils/                 # Formatters, validators
│
├── android/                       # Android native project
├── ios/                           # iOS native project
├── windows/                       # Windows native project
├── macos/                         # macOS native project
├── test/                          # Unit + widget tests
├── integration_test/              # Integration/E2E tests
└── l10n/                          # Localization ARB files
    ├── app_en.arb
    ├── app_fr.arb
    ├── app_sw.arb
    ├── app_ar.arb
    ├── app_ha.arb
    ├── app_yo.arb
    └── app_am.arb
```

### Feature Module Pattern

Each feature follows the same structure:
```
features/attendance/
├── screens/
│   ├── attendance_list_screen.dart
│   ├── mark_attendance_screen.dart
│   └── attendance_detail_screen.dart
├── widgets/
│   ├── student_attendance_card.dart
│   └── attendance_summary_widget.dart
├── providers/
│   ├── attendance_provider.dart       # Riverpod provider
│   └── attendance_repository.dart     # Data access (API + local DB)
└── models/
    └── attendance_models.dart         # Feature-specific view models
```

---

## 3. State Management (Riverpod)

### Why Riverpod
- Compile-time safety (no runtime `Provider.of` failures)
- Does not depend on `BuildContext` (testable without widget tree)
- Supports async providers natively (FutureProvider, StreamProvider)
- Auto-dispose for memory management
- Family providers for parameterized queries

### Provider Architecture

```dart
// API client provider
final apiClientProvider = Provider<ApiClient>((ref) {
  final authService = ref.watch(authServiceProvider);
  return ApiClient(authService: authService);
});

// Repository (handles API + offline)
final attendanceRepositoryProvider = Provider<AttendanceRepository>((ref) {
  final api = ref.watch(apiClientProvider);
  final db = ref.watch(databaseProvider);
  final sync = ref.watch(syncServiceProvider);
  return AttendanceRepository(api: api, db: db, syncService: sync);
});

// Data provider (used by UI)
final classAttendanceProvider = FutureProvider.family<List<AttendanceRecord>, String>((ref, classId) async {
  final repo = ref.watch(attendanceRepositoryProvider);
  return repo.getAttendanceForClass(classId);
});

// Offline-aware mutation
final markAttendanceProvider = StateNotifierProvider<MarkAttendanceNotifier, AsyncValue<void>>((ref) {
  return MarkAttendanceNotifier(ref.watch(attendanceRepositoryProvider));
});
```

---

## 4. Networking / API Layer

### Dio Client with JWT Interceptor

```dart
class ApiClient {
  late final Dio _dio;
  final AuthService _authService;

  ApiClient({required AuthService authService}) : _authService = authService {
    _dio = Dio(BaseOptions(
      baseUrl: AppConfig.apiBaseUrl, // brightpath-backend-delta.vercel.app
      connectTimeout: Duration(seconds: 15),
      receiveTimeout: Duration(seconds: 15),
      headers: {'X-BrightPath-Surface': 'app-flutter'},
    ));

    _dio.interceptors.addAll([
      _AuthInterceptor(authService),
      _RetryInterceptor(),
      _OfflineInterceptor(),  // Queue requests when offline
    ]);
  }
}

class _AuthInterceptor extends Interceptor {
  @override
  void onRequest(RequestOptions options, handler) async {
    final token = await _authService.getAccessToken();
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, handler) async {
    if (err.response?.statusCode == 401) {
      // Attempt token refresh, retry request
      final refreshed = await _authService.refreshToken();
      if (refreshed) {
        final retryResponse = await _dio.fetch(err.requestOptions);
        return handler.resolve(retryResponse);
      }
    }
    handler.next(err);
  }
}
```

### API Response Unwrapping

The NestJS backend wraps responses in `{ success, data, meta }`. The Dart client unwraps:

```dart
Future<T> get<T>(String path, {T Function(dynamic)? fromJson}) async {
  final response = await _dio.get(path);
  final body = response.data;
  if (body['success'] == true && fromJson != null) {
    return fromJson(body['data']);
  }
  throw ApiException(body['error']?['message'] ?? 'Unknown error');
}
```

---

## 5. Secure Token / Session Storage

| Platform | Storage Mechanism | Package |
|----------|------------------|---------|
| iOS | Keychain | `flutter_secure_storage` |
| Android | EncryptedSharedPreferences / Keystore | `flutter_secure_storage` |
| Windows | DPAPI | `flutter_secure_storage` |
| macOS | Keychain | `flutter_secure_storage` |

### Auth Flow

```
App Launch
  → Check flutter_secure_storage for refresh token
  → If exists: call supabase_flutter to refresh session
  → If valid: navigate to home (role-based)
  → If expired/missing: navigate to login screen

Login
  → supabase_flutter.auth.signInWithPassword()
  → Store access_token + refresh_token in secure storage
  → Fetch user profile + roles from NestJS backend
  → Cache roles locally (Drift)
  → Navigate to role-based home screen

Logout
  → Clear secure storage
  → Clear local database (Drift)
  → Clear sync queue
  → Navigate to login
```

---

## 6. Offline Local Storage (Drift/SQLite)

### Database Schema

```dart
// Core sync queue table
class SyncOperations extends Table {
  TextColumn get id => text()();
  TextColumn get operationType => text()(); // create, update, delete
  TextColumn get tableName => text()();
  TextColumn get data => text()(); // JSON-encoded
  IntColumn get timestamp => integer()();
  IntColumn get retries => integer().withDefault(const Constant(0))();
  TextColumn get status => text().withDefault(const Constant('pending'))(); // pending, syncing, failed, conflicted
  TextColumn get conflictStrategy => text().nullable()();
  TextColumn get serverVersion => text().nullable()(); // JSON for conflict resolution
  TextColumn get lastError => text().nullable()();
  TextColumn get tenantId => text()();

  @override
  Set<Column> get primaryKey => {id};
}

// Cached entity tables (one per domain entity)
class CachedStudents extends Table {
  TextColumn get id => text()();
  TextColumn get data => text()(); // JSON-encoded full record
  DateTimeColumn get updatedAt => dateTime()();
  BoolColumn get synced => boolean().withDefault(const Constant(true))();
  DateTimeColumn get syncedAt => dateTime().nullable()();
  TextColumn get tenantId => text()();

  @override
  Set<Column> get primaryKey => {id};
}

// Repeat for: CachedGrades, CachedAttendance, CachedInvoices,
//             CachedClasses, CachedCourses, CachedMessages
```

### Offline-First Repository Pattern

```dart
class AttendanceRepository {
  final ApiClient _api;
  final AppDatabase _db;
  final SyncService _sync;

  // READ: Local-first, then refresh from server
  Future<List<AttendanceRecord>> getAttendanceForClass(String classId) async {
    // 1. Return cached data immediately
    final cached = await _db.attendanceDao.getByClass(classId);

    // 2. If online, fetch fresh data in background
    if (await _sync.isOnline) {
      try {
        final fresh = await _api.get('/attendance/class/$classId');
        await _db.attendanceDao.upsertMany(fresh);
        return fresh;
      } catch (_) {
        return cached; // Network failed, use cache
      }
    }
    return cached;
  }

  // WRITE: Queue if offline, send if online
  Future<void> markAttendance(MarkAttendanceRequest request) async {
    // 1. Save to local DB immediately (optimistic)
    await _db.attendanceDao.upsert(request.toRecord());

    // 2. Queue sync operation
    await _sync.queueOperation(SyncOperation(
      id: uuid.v4(),
      type: 'create',
      table: 'attendance',
      data: request.toJson(),
      tenantId: request.tenantId,
      conflictStrategy: 'last-write-wins',
    ));

    // 3. Attempt immediate sync if online
    if (await _sync.isOnline) {
      await _sync.processQueue();
    }
  }
}
```

---

## 7. Sync / Queue / Retry Model

### Sync Engine

```dart
class SyncService {
  final AppDatabase _db;
  final ApiClient _api;
  final ConnectivityMonitor _connectivity;

  // Periodic sync: every 30 seconds when online
  Timer? _periodicSync;

  void startPeriodicSync() {
    _periodicSync = Timer.periodic(Duration(seconds: 30), (_) async {
      if (await isOnline) await processQueue();
    });
  }

  Future<void> processQueue() async {
    final pending = await _db.syncDao.getPendingOperations();
    for (final op in pending) {
      await _processOperation(op);
    }
  }

  Future<void> _processOperation(SyncOperation op) async {
    await _db.syncDao.updateStatus(op.id, 'syncing');
    try {
      // Conflict detection for updates/deletes
      if (op.type == 'update' || op.type == 'delete') {
        final serverRecord = await _api.get('/sync/record/${op.table}/${op.dataId}');
        if (_hasConflict(op, serverRecord)) {
          await _resolveConflict(op, serverRecord);
          return;
        }
      }

      // Execute the operation
      switch (op.type) {
        case 'create': await _api.post('/sync/record/${op.table}', data: op.data);
        case 'update': await _api.patch('/sync/record/${op.table}/${op.dataId}', data: op.data);
        case 'delete': await _api.delete('/sync/record/${op.table}/${op.dataId}');
      }

      await _db.syncDao.remove(op.id); // Success — remove from queue
    } catch (e) {
      if (op.retries >= 5) {
        await _db.syncDao.updateStatus(op.id, 'failed', error: e.toString());
      } else {
        await _db.syncDao.incrementRetry(op.id);
        // Exponential backoff: 2^retries seconds
      }
    }
  }
}
```

### Conflict Resolution

```dart
enum ConflictStrategy { lastWriteWins, serverWins, clientWins, manual }

bool _hasConflict(SyncOperation op, ServerRecord server) {
  return server.updatedAt.millisecondsSinceEpoch > op.timestamp;
}

Future<void> _resolveConflict(SyncOperation op, ServerRecord server) async {
  switch (op.conflictStrategy) {
    case 'last-write-wins':
      // Server is newer — discard client change
      await _db.syncDao.remove(op.id);
      await _db.updateCachedRecord(op.table, server);
    case 'server-wins':
      await _db.syncDao.remove(op.id);
      await _db.updateCachedRecord(op.table, server);
    case 'client-wins':
      // Re-send with force flag
      await _api.patch('/sync/record/${op.table}/${op.dataId}',
          data: op.data, queryParameters: {'force': 'true'});
      await _db.syncDao.remove(op.id);
    case 'manual':
      await _db.syncDao.updateStatus(op.id, 'conflicted',
          serverVersion: server.toJson());
      // UI will show conflict resolution dialog
  }
}
```

---

## 8. Push Notifications Strategy

| Channel | Technology | Use Case |
|---------|-----------|----------|
| Remote Push | Firebase Cloud Messaging (FCM) | New messages, grade releases, fee reminders |
| Local Notifications | flutter_local_notifications | Sync complete, offline queue alerts, timetable reminders |
| In-App | Riverpod + overlay | Real-time updates while app is foreground |

### FCM Integration

```dart
// Token registration with backend
Future<void> registerPushToken() async {
  final token = await FirebaseMessaging.instance.getToken();
  await _api.post('/notifications/register-device', data: {
    'token': token,
    'platform': Platform.isIOS ? 'ios' : 'android',
    'device_id': await _getDeviceId(),
  });
}

// Background message handler
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  // Show local notification
  // Optionally trigger background sync
}
```

---

## 9. Deep Linking / Navigation (go_router)

```dart
final router = GoRouter(
  initialLocation: '/login',
  redirect: (context, state) {
    final isLoggedIn = ref.read(authStateProvider).isAuthenticated;
    if (!isLoggedIn && !state.matchedLocation.startsWith('/login')) {
      return '/login';
    }
    return null;
  },
  routes: [
    GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),

    // Role-based home
    GoRoute(path: '/home', builder: (_, __) => const RoleBasedHomeScreen()),

    // Teacher routes
    GoRoute(path: '/teacher/attendance', builder: (_, __) => const AttendanceListScreen()),
    GoRoute(path: '/teacher/attendance/:classId', builder: (_, state) =>
        MarkAttendanceScreen(classId: state.pathParameters['classId']!)),
    GoRoute(path: '/teacher/grades', builder: (_, __) => const GradesScreen()),
    GoRoute(path: '/teacher/timetable', builder: (_, __) => const TimetableScreen()),
    GoRoute(path: '/teacher/messages', builder: (_, __) => const MessagesScreen()),

    // Parent routes
    GoRoute(path: '/parent/grades', builder: (_, __) => const ParentGradesScreen()),
    GoRoute(path: '/parent/attendance', builder: (_, __) => const ParentAttendanceScreen()),
    GoRoute(path: '/parent/fees', builder: (_, __) => const ParentFeesScreen()),
    GoRoute(path: '/parent/messages', builder: (_, __) => const ParentMessagesScreen()),

    // Student routes
    GoRoute(path: '/student/grades', builder: (_, __) => const StudentGradesScreen()),
    GoRoute(path: '/student/timetable', builder: (_, __) => const StudentTimetableScreen()),
    GoRoute(path: '/student/fees', builder: (_, __) => const StudentFeesScreen()),
  ],
);
```

Deep link scheme: `brightpath://` (registered in Android manifest + iOS Info.plist)

---

## 10. App Release / Distribution

| Platform | Distribution | Phase |
|----------|-------------|-------|
| Android | APK sideloading (Africa-common) → Play Store | Phase 2 |
| iOS | TestFlight → App Store | Phase 2 |
| Windows | Direct download (.msix) | Phase 3 |
| macOS | Direct download (.dmg) | Phase 3 |

### CI/CD for Flutter

```yaml
# GitHub Actions workflow
- name: Build Android APK
  run: cd apps/flutter && flutter build apk --release

- name: Build iOS
  run: cd apps/flutter && flutter build ios --release --no-codesign

- name: Run Flutter tests
  run: cd apps/flutter && flutter test --coverage
```

---

## 11. Package Boundaries

### What Lives in Flutter (`apps/flutter/`)

- All UI screens and widgets
- Navigation and routing
- Platform-specific integrations (camera, biometrics, file system)
- Local database (Drift) schema and DAOs
- Sync engine implementation
- Push notification handling
- State management (Riverpod providers)

### What Lives in Dart SDK (`packages/dart-sdk/`)

- API client (generated from OpenAPI spec)
- Domain model classes (generated from OpenAPI spec)
- Role hierarchy constants and utilities
- Validation rules (mirroring backend DTOs)
- Shared constants (assessment statuses, payment methods, etc.)
- Localization key definitions

### What Lives in Backend (source of truth)

- Business rules and calculations
- Data persistence and RLS
- Auth verification and role enforcement
- Payment processing
- Report generation
- Notification dispatch
- OpenAPI spec generation (Swagger)

---

## 12. Testing Strategy

| Level | Tool | What to Test |
|-------|------|-------------|
| **Unit** | `flutter_test` + `mockito` | Repositories, sync engine, conflict resolution, providers |
| **Widget** | `flutter_test` | Individual screens and widgets in isolation |
| **Integration** | `integration_test` | Full user flows (login → mark attendance → sync) |
| **Golden** | `golden_toolkit` | Visual regression testing for critical screens |
| **E2E** | Firebase Test Lab / Patrol | Real device testing on low-end Android |

### Key Test Scenarios

1. **Offline attendance marking** — queue → sync → verify on backend
2. **Conflict resolution** — simultaneous edits by teacher and admin
3. **Token refresh** — expired JWT → automatic refresh → retry
4. **Low-end device** — performance profiling on 2GB RAM Android
5. **Push notification** — receive → tap → deep link to correct screen
6. **Multi-tenant isolation** — switch tenant → verify data isolation
