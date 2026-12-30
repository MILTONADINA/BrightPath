import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import {
  evaluateDeviceSignal,
  type DeviceRiskClaims,
  type DeviceRiskPolicy,
  type DeviceSignalVerdict,
} from '../graph-security-operations-incidents-policy-helper';

/**
 * Feature 81 FR-004 / FR-005 / US-81.2 - client device claims are untrusted.
 *
 * A client may send `rooted`, `jailbroken`, `emulator`, `debug` (or the
 * "not rooted" value) in a body, query or header. Such a claim carries no
 * tenant, school, role or capability authority, must not by itself deny an
 * ordinary journey and must not leak into logs. The global ValidationPipe
 * runs with `forbidNonWhitelisted`, so an unstripped claim would 400 an
 * otherwise authorized request (a blanket denial), and the idempotency
 * fingerprint would differ between `rooted: true` and `rooted: false`. This
 * interceptor is therefore registered BEFORE IdempotencyInterceptor and runs
 * before every pipe: it removes the claim keys and records the policy verdict
 * on the request; it never throws.
 *
 * Only exact, top-level claim names are removed (no DTO declares any of them);
 * nested payload fields are left to their DTOs.
 */
export const DEVICE_CLAIM_BODY_KEYS: ReadonlySet<string> = new Set([
  'rooted',
  'isRooted',
  'is_rooted',
  'jailbroken',
  'isJailbroken',
  'is_jailbroken',
  'jailbreak',
  'emulator',
  'isEmulator',
  'is_emulator',
  'debug',
  'isDebug',
  'is_debug',
  'debugMode',
  'debug_mode',
  'deviceStatus',
  'device_status',
  'deviceRisk',
  'device_risk',
]);

/** Lower-case header names a client might use for device claims. */
export const DEVICE_CLAIM_HEADER_PATTERN =
  /^x-(device-(rooted|jailbroken|emulator|debug|status|risk|integrity)|rooted|jailbroken|debug-mode)$/;

/**
 * The active device-risk policy. FIRST_SCHOOL_PORTAL_V1 names none (portal
 * only; SECURITY_SPEC 2.3 leaves the per-profile response undecided), so it is
 * null: no claim changes any outcome. A future profile sets it through a
 * reviewed change that records policy id, version, false-positive path and
 * recovery (FR-005).
 */
export const ACTIVE_DEVICE_RISK_POLICY: DeviceRiskPolicy | null = null;

export interface DeviceClaimRequest {
  body?: unknown;
  query?: unknown;
  headers?: Record<string, unknown>;
  deviceRiskVerdict?: DeviceSignalVerdict;
}

const truthy = (v: unknown) => v === true || v === 'true' || v === '1';

/** Removes every device claim from the request and returns what was claimed. */
export function stripDeviceClaims(req: DeviceClaimRequest): DeviceRiskClaims {
  const claims: DeviceRiskClaims = {};
  const note = (key: string, value: unknown) => {
    const k = key.toLowerCase();
    if (k.includes('root'))
      claims.rooted = claims.rooted === true || truthy(value);
    else if (k.includes('jailbr'))
      claims.jailbroken = claims.jailbroken === true || truthy(value);
    else if (k.includes('emulator'))
      claims.emulator = claims.emulator === true || truthy(value);
    else if (k.includes('debug'))
      claims.debug = claims.debug === true || truthy(value);
  };
  const body = req.body;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const record = body as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (!DEVICE_CLAIM_BODY_KEYS.has(key)) continue;
      note(key, record[key]);
      delete record[key];
    }
  }
  // Express 5 exposes `req.query` as a getter that re-parses the URL on every
  // read, so deleting from it would not persist; a stripped copy is pinned as
  // an own property instead.
  const query = req.query;
  if (query && typeof query === 'object' && !Array.isArray(query)) {
    const entries = Object.entries(query as Record<string, unknown>);
    if (entries.some(([k]) => DEVICE_CLAIM_BODY_KEYS.has(k))) {
      const kept: Record<string, unknown> = {};
      for (const [k, v] of entries) {
        if (DEVICE_CLAIM_BODY_KEYS.has(k)) note(k, v);
        else kept[k] = v;
      }
      Object.defineProperty(req, 'query', {
        value: kept,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    }
  }
  if (req.headers) {
    for (const key of Object.keys(req.headers)) {
      if (!DEVICE_CLAIM_HEADER_PATTERN.test(key.toLowerCase())) continue;
      note(key, req.headers[key]);
      delete req.headers[key];
    }
  }
  return claims;
}

@Injectable()
export class DeviceClaimStripInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() === 'http') {
      const req = context.switchToHttp().getRequest<DeviceClaimRequest>();
      const claims = stripDeviceClaims(req);
      req.deviceRiskVerdict = evaluateDeviceSignal(
        claims,
        ACTIVE_DEVICE_RISK_POLICY,
      );
    }
    return next.handle();
  }
}
