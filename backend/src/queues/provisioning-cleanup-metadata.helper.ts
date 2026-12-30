import { Prisma } from '@prisma/client';

const CLEANUP_RESOURCES = [
  'student',
  'staff',
  'guardian',
  'public_user',
  'role',
  'profile',
] as const;

type CleanupResource = (typeof CLEANUP_RESOURCES)[number];

export function authUserMissing(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const value = error as {
    code?: unknown;
    status?: unknown;
    message?: unknown;
  };
  const message = typeof value.message === 'string' ? value.message : '';
  return (
    value.status === 404 ||
    value.code === 'user_not_found' ||
    message.toLowerCase().includes('user not found')
  );
}

function isCleanupResource(value: string): value is CleanupResource {
  return CLEANUP_RESOURCES.some((resource) => resource === value);
}

export function parseCleanupMetadata(metadata: Prisma.JsonValue | null): {
  userId: string;
  resources: Set<CleanupResource>;
} {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new Error('Cleanup metadata is missing');
  }
  const raw = metadata;
  if (typeof raw.auth_user_id !== 'string' || !raw.auth_user_id) {
    throw new Error('Cleanup auth identity is missing');
  }
  if (!Array.isArray(raw.resources)) {
    throw new Error('Cleanup resource set is missing');
  }
  const resources = new Set<CleanupResource>();
  for (const resource of raw.resources) {
    if (typeof resource !== 'string' || !isCleanupResource(resource)) {
      throw new Error('Cleanup resource set is invalid');
    }
    resources.add(resource);
  }
  return { userId: raw.auth_user_id, resources };
}
