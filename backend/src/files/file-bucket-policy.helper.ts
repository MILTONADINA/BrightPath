import { DomainException, ErrorCode } from '../common/errors';

/**
 * Private-bucket catalogue for the file lifecycle (FR-002, FR-005).
 *
 * Every bucket the platform touches is private. `staging` is the only bucket a
 * client-held capability may write; `promoted` has no client write grant.
 */
export type FileBucketRole =
  'staging' | 'quarantine' | 'promoted' | 'issued' | 'legacy';

export interface FileBucketPolicy {
  readonly name: string;
  readonly role: FileBucketRole;
  readonly isPublic: false;
  readonly clientWritable: boolean;
}

export const FILE_BUCKET_POLICIES: readonly FileBucketPolicy[] = [
  {
    name: 'file-quarantine',
    role: 'quarantine',
    isPublic: false,
    clientWritable: false,
  },
  { name: 'uploads', role: 'legacy', isPublic: false, clientWritable: false },
  {
    name: 'shared-resources',
    role: 'legacy',
    isPublic: false,
    clientWritable: false,
  },
  {
    name: 'student-photos',
    role: 'legacy',
    isPublic: false,
    clientWritable: false,
  },
  {
    name: 'file-staging',
    role: 'staging',
    isPublic: false,
    clientWritable: true,
  },
  {
    name: 'file-promoted',
    role: 'promoted',
    isPublic: false,
    clientWritable: false,
  },
  // Content-addressed issued-document artifacts (FR-008): backend write only.
  {
    name: 'issued-documents',
    role: 'issued',
    isPublic: false,
    clientWritable: false,
  },
];

/** Provider bucket metadata as returned by a storage listing. */
export interface ObservedBucket {
  readonly name: string;
  readonly public?: boolean | null;
}

/**
 * Fails closed when a known bucket is observed public or a bucket is unknown.
 * Returns the names that violate the private-bucket rule.
 */
export function findNonPrivateBuckets(
  observed: readonly ObservedBucket[],
): string[] {
  const known = new Set(FILE_BUCKET_POLICIES.map((b) => b.name));
  return observed
    .filter((b) => known.has(b.name) && b.public !== false)
    .map((b) => b.name);
}

export function assertBucketsPrivate(observed: readonly ObservedBucket[]) {
  const bad = findNonPrivateBuckets(observed);
  if (bad.length > 0) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'A file bucket is not private; file operations are disabled.',
      { bucketCount: bad.length },
    );
  }
}

export function bucketPolicy(name: string): FileBucketPolicy | undefined {
  return FILE_BUCKET_POLICIES.find((b) => b.name === name);
}
