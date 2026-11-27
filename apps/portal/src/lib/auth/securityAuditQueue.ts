export interface SecurityAuditPayload {
  event_type: string;
  user_id?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

interface QueuedSecurityAudit {
  actorId: string;
  payload: SecurityAuditPayload;
  queuedAt: string;
}

const STORAGE_KEY = 'brightpath_security_audit_queue_v1';

function auditStorage(): Storage {
  if (typeof window === 'undefined' || !window.localStorage) {
    throw new Error('Durable security-audit storage is unavailable');
  }
  return window.localStorage;
}

function readQueue(): QueuedSecurityAudit[] {
  const raw = auditStorage().getItem(STORAGE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) throw new Error('Security-audit queue is corrupt');
  return parsed as QueuedSecurityAudit[];
}

function writeQueue(entries: QueuedSecurityAudit[]): void {
  const storage = auditStorage();
  if (entries.length === 0) storage.removeItem(STORAGE_KEY);
  else storage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

/** Persist an authenticated event before allowing a failed delivery to vanish. */
export function enqueueSecurityAudit(actorId: string, payload: SecurityAuditPayload): void {
  const entries = readQueue();
  entries.push({ actorId, payload, queuedAt: new Date().toISOString() });
  writeQueue(entries);
}

/** Retry only the current authenticated actor's rows; never reattribute on login. */
export async function flushSecurityAuditQueue(
  actorId: string,
  deliver: (payload: SecurityAuditPayload) => Promise<unknown>
): Promise<void> {
  const entries = readQueue();
  if (entries.length === 0) return;

  const retained: QueuedSecurityAudit[] = [];
  let deliveryBlocked = false;
  for (const entry of entries) {
    if (entry.actorId !== actorId || deliveryBlocked) {
      retained.push(entry);
      continue;
    }
    try {
      await deliver(entry.payload);
    } catch {
      retained.push(entry);
      deliveryBlocked = true;
    }
  }
  writeQueue(retained);
}

export const SECURITY_AUDIT_QUEUE_KEY = STORAGE_KEY;
