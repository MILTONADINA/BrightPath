/**
 * Feature 30 FR-092: the operator roster, read from the configured file on
 * every check and answered only when it verifies now against the boot policy of
 * the installed boot source. Anything else answers null, so every operator is
 * refused. The boot source is looked up, not imported, so this module takes no
 * dependency on the release-authority module.
 */
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { bootControlContext } from '../../release-authority/release-authority-control-context.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { revokedKeyIds } from '../../release-authority/release-authority-revocation.helper';
import { deploymentTargetKey } from '../../release-authority/release-authority.types';
import { verifyOperatorRoster } from './authority-operator-roster.helper';
import type {
  OperatorRoster,
  OperatorRosterSource,
} from './authority-source.ports';
import type { RoleGrantClient } from './role-grant.resolver';

export const OPERATOR_ROSTER_FILE_VARIABLE = 'BRIGHTPATH_OPERATOR_ROSTER_FILE';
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

@Injectable()
export class FileOperatorRosterSource implements OperatorRosterSource {
  constructor(private readonly modules: ModuleRef) {}

  async current(tx: RoleGrantClient): Promise<OperatorRoster | null> {
    const path = process.env[OPERATOR_ROSTER_FILE_VARIABLE];
    if (!path || !isAbsolute(path)) return null;
    try {
      const context = this.installedContext();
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
      const roster = {
        record,
        anchors: context.policy,
        revokedKeyIds: revoked,
      };
      return verifyOperatorRoster(roster, new Date()) ? roster : null;
    } catch {
      return null;
    }
  }

  private installedContext() {
    const boot = this.modules.get<ReleaseAuthorityBootSource>(
      RELEASE_AUTHORITY_BOOT,
      { strict: false },
    );
    return bootControlContext(boot, process.env, new Date());
  }
}
