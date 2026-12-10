import { createHmac } from 'node:crypto';
import type {
  SystemEmailCompatibilityOptions,
  SystemEmailContext,
  SystemEmailEnvelope,
  SystemEmailPolicy,
  SystemEmailResolution,
} from './system-email-boundary.types';
import { SYSTEM_EMAIL_PURPOSES } from './system-email-issuance.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const mailbox = /^[^\s@<>,;\r\n]+@[^\s@<>,;\r\n]+\.[^\s@<>,;\r\n]+$/;

/** No ceiling is defaulted: a policy without a positive number for every purpose denies. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function positiveInteger(value: unknown): boolean {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function admittedLimits(limits: unknown): boolean {
  if (!isRecord(limits)) return false;
  if (!positiveInteger(limits.windowSeconds)) return false;
  const perPurpose = limits.perPurpose;
  if (!isRecord(perPurpose)) return false;
  return SYSTEM_EMAIL_PURPOSES.every((purpose) =>
    positiveInteger(perPurpose[purpose]),
  );
}

export function assertSystemContext(context: SystemEmailContext): void {
  if (
    context.kind !== 'system' ||
    !SYSTEM_EMAIL_PURPOSES.includes(context.purpose) ||
    typeof context.issuanceId !== 'string' ||
    !UUID.test(context.issuanceId) ||
    Object.keys(context).some(
      (key) => !['kind', 'purpose', 'issuanceId'].includes(key),
    )
  )
    throw new Error('SYSTEM_EMAIL_INVALID_CONTEXT');
}

export function buildSystemEnvelope(
  context: SystemEmailContext,
  resolution: SystemEmailResolution,
  policy: SystemEmailPolicy,
): SystemEmailEnvelope {
  const origin = new URL(resolution.origin);
  if (
    policy.enabled !== true ||
    typeof policy.namespace !== 'string' ||
    !policy.namespace ||
    typeof policy.providerAccount !== 'string' ||
    !policy.providerAccount ||
    typeof policy.sender !== 'string' ||
    !mailbox.test(policy.sender) ||
    !Buffer.isBuffer(policy.fingerprintKey) ||
    policy.fingerprintKey.length < 32 ||
    !Number.isSafeInteger(policy.maxPayloadBytes) ||
    policy.maxPayloadBytes <= 0 ||
    !admittedLimits(policy.issuanceLimits) ||
    resolution.purpose !== context.purpose ||
    resolution.issuanceId !== context.issuanceId ||
    typeof resolution.sourceId !== 'string' ||
    !UUID.test(resolution.sourceId) ||
    !Number.isInteger(resolution.generation) ||
    resolution.generation < 0 ||
    resolution.admitted !== true ||
    !(resolution.expiresAt instanceof Date) ||
    !(resolution.expiresAt.getTime() > Date.now()) ||
    typeof resolution.recipient !== 'string' ||
    !mailbox.test(resolution.recipient) ||
    origin.protocol !== 'https:' ||
    origin.origin !== resolution.origin ||
    !policy.approvedOrigins.includes(resolution.origin) ||
    !resolution.templateVersion ||
    !policy.templateVersions.includes(resolution.templateVersion) ||
    typeof resolution.subject !== 'string' ||
    /[\r\n]/.test(resolution.subject) ||
    typeof resolution.html !== 'string' ||
    typeof resolution.text !== 'string'
  )
    throw new Error('SYSTEM_EMAIL_ENVELOPE_DENIED');
  const envelope = {
    to: resolution.recipient,
    from: policy.sender,
    subject: resolution.subject,
    html: resolution.html,
    text: resolution.text,
  };
  if (
    Buffer.byteLength(JSON.stringify(envelope), 'utf8') > policy.maxPayloadBytes
  )
    throw new Error('SYSTEM_EMAIL_PAYLOAD_DENIED');
  // Template adapters own rendering; every explicit URL must remain on the approved origin.
  const urls =
    `${envelope.html}\n${envelope.text}`.match(/https?:\/\/[^\s<>"']+/gi) || [];
  if (
    urls.some((url) => {
      const target = new URL(url.replace(/&amp;/g, '&'));
      return (
        target.origin !== origin.origin ||
        !!target.username ||
        !!target.password
      );
    })
  )
    throw new Error('SYSTEM_EMAIL_ORIGIN_DENIED');
  return Object.freeze(envelope);
}

export function systemEmailFingerprint(
  context: SystemEmailContext,
  resolution: SystemEmailResolution,
  policy: SystemEmailPolicy,
  envelope: SystemEmailEnvelope,
): string {
  return createHmac('sha256', policy.fingerprintKey)
    .update(
      JSON.stringify([
        policy.namespace,
        policy.providerAccount,
        context.purpose,
        context.issuanceId,
        resolution.sourceId,
        resolution.generation,
        resolution.templateVersion,
        resolution.origin,
        envelope.to,
        envelope.from,
        envelope.subject,
        envelope.html,
        envelope.text,
        ...(resolution.invitationAuthority
          ? [
              resolution.invitationAuthority.tenantId,
              resolution.invitationAuthority.organizationId,
              resolution.invitationAuthority.inviterId,
            ]
          : []),
      ]),
    )
    .digest('hex');
}

export function assertCompatibleSystemOptions(
  options: SystemEmailCompatibilityOptions,
  envelope: SystemEmailEnvelope,
): void {
  if (
    Object.keys(options).some(
      (key) => !['to', 'from', 'subject', 'html', 'text'].includes(key),
    ) ||
    options.to !== envelope.to ||
    options.subject !== envelope.subject ||
    options.html !== envelope.html ||
    options.text !== envelope.text ||
    (options.from !== undefined && options.from !== envelope.from)
  )
    throw new Error('SYSTEM_EMAIL_OPTIONS_MISMATCH');
}
