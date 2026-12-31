import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { bootControlContext } from '../../release-authority/release-authority-control-context.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { revokedKeyIds } from '../../release-authority/release-authority-revocation.helper';
import { deploymentTargetKey } from '../../release-authority/release-authority.types';
import type {
  OperatorRoster,
  OperatorRosterSource,
} from './authority-source.ports';
import type { RoleGrantClient } from './role-grant.resolver';

export const OPERATOR_ROSTER_FILE_ENV =
  'BRIGHTPATH_PLATFORM_OPERATOR_ROSTER_FILE';
export const OPERATOR_ROSTER_MAX_BYTES = 256 * 1024;

/**
 * The bytes of a regular file of at most the cap, else null. Non-blocking, so
 * a pipe named by mistake cannot hang a request.
 */
async function readRosterFile(path: string): Promise<string | null> {
  const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    if (!(await file.stat()).isFile()) return null;
    const buffer = Buffer.alloc(OPERATOR_ROSTER_MAX_BYTES + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await file.read(
        buffer,
        length,
        buffer.length - length,
        null,
      );
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    if (length === 0 || length > OPERATOR_ROSTER_MAX_BYTES) return null;
    return buffer.toString('utf8', 0, length);
  } finally {
    await file.close();
  }
}

type RevocationReader = Parameters<typeof revokedKeyIds>[0];

/**
 * Feature 30 FR-092: the signed operator roster as installed on this
 * deployment. Nothing is cached, so a replaced file is seen at the next
 * question. It returns a record, never a verdict: FR-091 verifies it. The
 * anchors come only from the installed boot source, never from the
 * environment or the file.
 */
@Injectable()
export class InstalledOperatorRosterSource implements OperatorRosterSource {
  constructor(private readonly moduleRef: ModuleRef) {}

  async current(tx: RoleGrantClient): Promise<OperatorRoster | null> {
    const path = process.env[OPERATOR_ROSTER_FILE_ENV];
    if (!path || !isAbsolute(path)) return null;
    try {
      const boot = this.moduleRef.get<ReleaseAuthorityBootSource>(
        RELEASE_AUTHORITY_BOOT,
        { strict: false },
      );
      const context = bootControlContext(boot, process.env, new Date());
      if (!context) return null;
      const record = await readRosterFile(path);
      if (record === null) return null;
      // A set that cannot be read in full refuses: it throws into the catch.
      // The callers pass the Prisma client or its transaction, narrowed by type;
      // one without this table throws too.
      const revoked = await revokedKeyIds(
        tx as RoleGrantClient & RevocationReader,
        deploymentTargetKey(context.target),
      );
      return { record, anchors: context.policy, revokedKeyIds: revoked };
    } catch {
      return null;
    }
  }
}
