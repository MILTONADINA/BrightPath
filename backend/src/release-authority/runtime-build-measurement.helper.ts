import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import type { ArtifactBuildObservation } from './release-authority.types';

/** Independent full emitted backend tree; symlinks/special files never count. */
export function measureRuntimeBuild(
  root: string,
  provenance: string,
): ArtifactBuildObservation {
  const files: Record<string, string> = {};
  const visit = (dir: string, prefix: string) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      const key = `${prefix}${name}`;
      const stat = lstatSync(path);
      if (stat.isDirectory()) visit(path, `${key}/`);
      else if (stat.isFile()) files[key] = sha256Digest(readFileSync(path));
      else throw new Error('BOOT_BUILD_MEMBER_UNMEASURED');
    }
  };
  visit(root, '');
  if (Object.keys(files).length === 0) throw new Error('BOOT_BUILD_EMPTY');
  return {
    members: [{ kind: 'backend', digest: sha256Digest(canonicalJson(files)) }],
    provenance_digest: provenance,
  };
}
