/**
 * Feature 30 FR-092: the operator roster, read from the configured file on
 * every check and answered only when it verifies now against the boot policy of
 * the installed boot source. Anything else answers null, so every operator is
 * refused. The boot source is looked up, not imported, so this module takes no
 * dependency on the release-authority module.
 */
import { readFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { bootControlContext } from '../../release-authority/release-authority-control-context.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../../release-authority/release-authority-gate.helper';
import type { BootPolicy } from '../../release-authority/release-authority.types';
import { verifyOperatorRoster } from './authority-operator-roster.helper';
import type {
  OperatorRoster,
  OperatorRosterSource,
} from './authority-source.ports';

export const OPERATOR_ROSTER_FILE_VARIABLE = 'BRIGHTPATH_OPERATOR_ROSTER_FILE';

@Injectable()
export class FileOperatorRosterSource implements OperatorRosterSource {
  constructor(private readonly modules: ModuleRef) {}

  async current(): Promise<OperatorRoster | null> {
    const path = process.env[OPERATOR_ROSTER_FILE_VARIABLE];
    if (!path || !isAbsolute(path)) return null;
    try {
      const anchors = this.installedPolicy();
      if (!anchors) return null;
      const roster = { record: await readFile(path, 'utf8'), anchors };
      return verifyOperatorRoster(roster, new Date()) ? roster : null;
    } catch {
      return null;
    }
  }

  private installedPolicy(): BootPolicy | null {
    const boot = this.modules.get<ReleaseAuthorityBootSource>(
      RELEASE_AUTHORITY_BOOT,
      { strict: false },
    );
    return bootControlContext(boot, process.env, new Date())?.policy ?? null;
  }
}
