/**
 * Feature 55 US-55.5 AC-55.5-2: the build identity is the commit of the running
 * build, read from the deployment's build variable through the configuration
 * service. Missing or malformed is no identity: nothing is guessed.
 */
import { createHash } from 'crypto';
import type { ConfigService } from '@nestjs/config';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import {
  artifactDigest,
  type ArtifactBinding,
} from '../api-provider-observability.helper';

export const BUILD_COMMIT_VARIABLE = 'VERCEL_GIT_COMMIT_SHA';
const COMMIT = /^[0-9a-f]{40}$/;

export function buildArtifactBinding(
  config: Pick<ConfigService, 'get'>,
): ArtifactBinding | null {
  const commit = config.get<string>(BUILD_COMMIT_VARIABLE);
  if (typeof commit !== 'string' || !COMMIT.test(commit)) return null;
  const environment = config.get<string>('VERCEL_ENV') ?? 'local';
  const catalogueDigest = createHash('sha256')
    .update(
      JSON.stringify(
        RELEASE_CATALOGUE_ENTRIES.map((e) => [
          e.catalogue_operation_id,
          e.binding,
        ]),
      ),
    )
    .digest('hex');
  return { treeHash: commit, catalogueDigest, environment };
}

export function buildDigest(config: Pick<ConfigService, 'get'>): string | null {
  return artifactDigest(buildArtifactBinding(config));
}
