# BrightPath: Security Specification

> Production security requirements for all surfaces
> Date: 2026-03-20
> Status: Active — must be implemented before each phase ships
> Related: [PREFLIGHT_CHECKLIST.md](../PREFLIGHT_CHECKLIST.md) | [SURFACE_GUARDRAILS.md](../guardrails/SURFACE_GUARDRAILS.md)

---

## 1. Backend Security (NestJS)

### 1.1 Helmet.js Configuration

Install and configure in `backend/src/main.ts`:

```bash
npm install helmet
```

```typescript
import helmet from 'helmet';

// In bootstrap():
app.use(
  helmet({
    frameguard: { action: 'deny' },
    noSniff: true,
    hidePoweredBy: true,
    dnsPrefetchControl: { allow: false },
    ieNoOpen: true,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    // CSP unnecessary for JSON-only API. Enable selectively for Swagger UI.
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false, // breaks mobile clients
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // required for mobile
  }),
);
```

### 1.2 Rate Limiting

Install and configure globally:

```bash
npm install @nestjs/throttler
```

```typescript
// app.module.ts
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 3 },   // 3 req/sec burst
      { name: 'medium', ttl: 10000, limit: 20 }, // 20 req/10sec
      { name: 'long', ttl: 60000, limit: 100 },  // 100 req/min
    ]),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
```

Per-endpoint overrides for sensitive operations:

```typescript
// Auth endpoints: strict
@Throttle({ short: { ttl: 60000, limit: 5 } }) // 5 attempts/minute
@Post('login')
async login() {}

// Public lookup: moderate
@Throttle({ short: { ttl: 60000, limit: 10 } }) // 10/minute
@Get('username/exists')
async checkUsername() {}

// Sync endpoints: generous (offline queue bursts)
@Throttle({ short: { ttl: 1000, limit: 20 } }) // 20/sec for sync
@Post('sync/record/:table')
async syncRecord() {}
```

Surface-aware rate limiting via `X-BrightPath-Surface` header:

| Surface | Default Rate | Burst | Rationale |
|---------|-------------|-------|-----------|
| `portal` | 100/min | 300/min | Admin workflows, data-dense |
| `app-android`, `app-ios` | 200/min | 500/min | Sync bursts after offline |
| `marketing` | 30/min | 60/min | Public site, prevent scraping |
| `pwa` | 100/min | 300/min | Same as portal |

### 1.3 CSRF — Not Required for JWT-Only Auth

After research: **CSRF tokens are NOT needed** when the API uses Bearer token authentication exclusively (no cookies). CSRF attacks exploit browser-automatic cookie attachment. Since BrightPath uses `Authorization: Bearer <JWT>` headers (not cookies), CSRF is not a vector.

**Action:** Remove the frontend CSRF token generation (`src/lib/csrf.ts`) to avoid false security. The `X-CSRF-Token` header adds overhead with zero protection when cookies are not used for auth.

**Exception:** If BrightPath ever introduces cookie-based sessions (e.g., for SSR marketing site auth), CSRF protection must be added at that point.

### 1.4 Input Sanitization

Replace regex-based `sanitizeHtml()` with a production library:

```bash
npm install xss
```

```typescript
import xss from 'xss';

// Create a sanitizer with strict options
const sanitizer = new xss.FilterXSS({
  whiteList: {}, // No HTML tags allowed in API inputs
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
});

// Use in a global pipe or interceptor
export function sanitize(input: string): string {
  return sanitizer.process(input);
}
```

### 1.5 Idempotency Keys

For all state-changing operations (POST, PATCH, DELETE):

```typescript
// Client sends: X-Idempotency-Key: <uuid>
// Server stores in Redis with 24h TTL

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private redis: RedisService) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest();
    const key = request.headers['x-idempotency-key'];

    if (key && ['POST', 'PATCH', 'DELETE'].includes(request.method)) {
      const cached = await this.redis.get(`idempotency:${key}`);
      if (cached) return of(JSON.parse(cached)); // Return cached response

      const response = await lastValueFrom(next.handle());
      await this.redis.setex(`idempotency:${key}`, 86400, JSON.stringify(response));
      return of(response);
    }
    return next.handle();
  }
}
```

### 1.6 MFA Implementation

Replace `MOCK_SECRET` with real TOTP:

```bash
npm install otplib qrcode
```

```typescript
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';

// Setup: generate secret + QR code
async setupMFA(userId: string) {
  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(user.email, 'BrightPath', secret);
  const qrCode = await QRCode.toDataURL(otpauth);

  // Store encrypted secret in user_mfa table
  await this.prisma.user_mfa.upsert({
    where: { user_id: userId },
    update: { secret: encrypt(secret), is_enabled: false },
    create: { user_id: userId, secret: encrypt(secret), method: 'totp' },
  });

  // Generate 10 backup codes
  const backupCodes = Array.from({ length: 10 }, () => randomBytes(4).toString('hex'));
  await this.prisma.backup_codes.createMany({ ... });

  return { qrCode, backupCodes };
}

// Verify: check code
async verifyMFA(userId: string, code: string): Promise<boolean> {
  const mfa = await this.prisma.user_mfa.findUnique({ where: { user_id: userId } });
  return authenticator.verify({ token: code, secret: decrypt(mfa.secret) });
}
```

---

## 2. Flutter App Security

### 2.1 Certificate Pinning

```dart
// In Dio configuration
import 'dart:io';

Dio createPinnedClient() {
  final dio = Dio();
  (dio.httpClientAdapter as IOHttpClientAdapter).createHttpClient = () {
    final client = HttpClient();
    client.badCertificateCallback = (X509Certificate cert, String host, int port) {
      // Pin to your API domain's certificate fingerprint
      final validFingerprints = [
        'SHA256:AB:CD:EF:...',  // Primary cert
        'SHA256:12:34:56:...',  // Backup cert (for rotation)
      ];
      final certFingerprint = sha256Fingerprint(cert);
      return validFingerprints.contains(certFingerprint);
    };
    return client;
  };
  return dio;
}
```

**Rotation strategy:** Always pin TWO certificates (current + next). Update the backup pin before rotating the server certificate. Ship an app update with the new pin before the old cert expires.

### 2.2 Secure Storage

```dart
// ALWAYS use for: JWT tokens, refresh tokens, user secrets
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

final secureStorage = FlutterSecureStorage(
  aOptions: AndroidOptions(encryptedSharedPreferences: true),
  iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
);

// NEVER use SharedPreferences for sensitive data
// SharedPreferences stores in plaintext XML on Android
```

### 2.3 Root/Jailbreak Detection

```dart
// Check on app startup
import 'package:flutter_jailbreak_detection/flutter_jailbreak_detection.dart';

final isCompromised = await FlutterJailbreakDetection.jailbroken;
if (isCompromised) {
  // Show warning — do NOT block entirely (many African users root for storage)
  // Log to analytics for awareness
  showSecurityWarningDialog();
}
```

### 2.4 Code Obfuscation

```bash
# Release builds only
flutter build apk --release --obfuscate --split-debug-info=build/symbols/
flutter build ios --release --obfuscate --split-debug-info=build/symbols/

# Upload symbols to Crashlytics for readable stack traces
firebase crashlytics:symbols:upload --app=1:123:android:abc build/symbols/
```

### 2.5 Deep Link Validation

```dart
// In go_router redirect
redirect: (context, state) {
  final uri = state.uri;

  // Validate: only allow known schemes and hosts
  if (uri.scheme != 'brightpath' && uri.scheme != 'https') return '/';
  if (uri.host != '' && uri.host != 'bright-path-ten.vercel.app') return '/';

  // Sanitize all path parameters
  for (final param in state.pathParameters.values) {
    if (!RegExp(r'^[a-zA-Z0-9\-]+$').hasMatch(param)) return '/';
  }

  return null; // Allow navigation
},
```

### 2.6 Biometric Re-Authentication

```dart
import 'package:local_auth/local_auth.dart';

Future<bool> requireBiometricForSensitiveAction() async {
  final localAuth = LocalAuthentication();
  final canCheck = await localAuth.canCheckBiometrics;
  if (!canCheck) return true; // Skip if device doesn't support

  return localAuth.authenticate(
    localizedReason: 'Verify your identity to submit grades',
    options: AuthenticationOptions(biometricOnly: true),
  );
}

// Use before: grade submission, payment initiation, role changes, data export
```

---

## 3. Data Privacy (African Regulations)

### Requirements by Jurisdiction

| Regulation | Country | Key Requirements |
|-----------|---------|-----------------|
| Data Protection Act 2019 | Kenya | Consent for processing; data minimization; right to erasure; Data Commissioner registration |
| POPIA | South Africa | Consent; purpose limitation; information officer appointment; cross-border transfer restrictions |
| NDPR/NDPA 2023 | Nigeria | Consent; data protection impact assessment; 72-hour breach notification; DPO appointment |
| AU Convention on Cyber Security | Pan-African | Framework — individual country laws take precedence |

### BrightPath Compliance Checklist

| Requirement | Implementation |
|-------------|---------------|
| **Consent collection** | Consent recorded in `data_processing_consents` table with timestamp, purpose, version |
| **Data minimization** | Collect only fields needed for educational function; no tracking beyond product use |
| **Right to erasure** | GDPR controller (`/gdpr/delete-data`) deletes or anonymizes user data; cascade to all related tables |
| **Data export** | GDPR controller (`/gdpr/export-data`) exports user data in JSON format |
| **Breach notification** | Incident response procedure documented; 72-hour notification to Data Commissioner |
| **Cross-border transfer** | Data stored in Supabase (US-West-2); document adequacy decision or consent for cross-border |
| **Minor data protection** | Parent/guardian consent required for student data processing; stored in `parental_consents` table |
| **Data retention** | Audit logs: 2 years. Student records: 10 years post-graduation. Financial: 7 years. Communications: 1 year. |
| **Encryption at rest** | Supabase provides; verify encryption is enabled |
| **Encryption in transit** | TLS 1.2+ enforced for all API calls; certificate pinning on mobile |

---

## 4. Error Code Taxonomy

### Structure

Follow the Stripe/Twilio pattern: `domain.category.specific_error`

```json
{
  "success": false,
  "error": {
    "code": "ATTENDANCE.RECORD.ALREADY_EXISTS",
    "message": "Attendance for this class and date has already been recorded.",
    "status": 409,
    "details": {
      "class_id": "uuid",
      "date": "2026-03-20",
      "existing_record_id": "uuid"
    }
  }
}
```

### Error Code Registry

| Code | Status | When |
|------|--------|------|
| `AUTH.TOKEN.EXPIRED` | 401 | JWT expired, refresh required |
| `AUTH.TOKEN.INVALID` | 401 | JWT signature invalid |
| `AUTH.ROLE.INSUFFICIENT` | 403 | User lacks required role |
| `AUTH.TENANT.MISMATCH` | 403 | User accessing wrong tenant |
| `AUTH.MFA.REQUIRED` | 403 | MFA verification needed |
| `AUTH.RATE_LIMITED` | 429 | Too many login attempts |
| `STUDENT.NOT_FOUND` | 404 | Student ID not found in tenant |
| `STUDENT.NOT_ENROLLED` | 400 | Student not enrolled in class |
| `ATTENDANCE.ALREADY_EXISTS` | 409 | Duplicate attendance record |
| `ATTENDANCE.DATE_INVALID` | 400 | Future date or too far in past |
| `GRADE.LOCKED` | 403 | Assessment is locked/published |
| `GRADE.OUT_OF_RANGE` | 400 | Score exceeds maximum marks |
| `GRADE.ALREADY_PUBLISHED` | 409 | Grades already released |
| `PAYMENT.INSUFFICIENT_FUNDS` | 402 | M-Pesa STK push failed — insufficient |
| `PAYMENT.GATEWAY_ERROR` | 502 | Payment gateway unreachable |
| `PAYMENT.DUPLICATE` | 409 | Idempotency key already processed |
| `QUOTA.EXCEEDED` | 403 | Tenant plan limit reached |
| `QUOTA.STUDENTS_LIMIT` | 403 | Student count exceeds plan |
| `FILE.TYPE_NOT_ALLOWED` | 400 | File MIME type not in allowlist |
| `FILE.SIZE_EXCEEDED` | 400 | File exceeds maximum size |
| `SYNC.CONFLICT` | 409 | Server record newer than client |
| `SYNC.DEPENDENCY_MISSING` | 400 | Referenced record not yet synced |
| `VALIDATION.FIELD_REQUIRED` | 400 | Required field missing |
| `VALIDATION.FIELD_INVALID` | 400 | Field fails validation constraint |

### Implementation

```typescript
// backend/src/common/errors/error-codes.ts
export enum ErrorCode {
  AUTH_TOKEN_EXPIRED = 'AUTH.TOKEN.EXPIRED',
  AUTH_ROLE_INSUFFICIENT = 'AUTH.ROLE.INSUFFICIENT',
  ATTENDANCE_ALREADY_EXISTS = 'ATTENDANCE.ALREADY_EXISTS',
  GRADE_LOCKED = 'GRADE.LOCKED',
  PAYMENT_INSUFFICIENT_FUNDS = 'PAYMENT.INSUFFICIENT_FUNDS',
  QUOTA_EXCEEDED = 'QUOTA.EXCEEDED',
  SYNC_CONFLICT = 'SYNC.CONFLICT',
  // ...
}

// Usage in service:
throw new ConflictException({
  code: ErrorCode.ATTENDANCE_ALREADY_EXISTS,
  message: 'Attendance for this class and date has already been recorded.',
  details: { class_id: classId, date },
});
```

Publish error codes in the OpenAPI spec so both TypeScript and Dart clients can handle them:

```typescript
@ApiResponse({
  status: 409,
  description: 'Attendance record already exists',
  schema: {
    properties: {
      code: { type: 'string', example: 'ATTENDANCE.ALREADY_EXISTS' },
      message: { type: 'string' },
    },
  },
})
```
