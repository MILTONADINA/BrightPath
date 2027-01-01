import { Injectable } from '@nestjs/common';

export interface CommExportLimits {
  row_limit: number;
  retention_seconds: number;
  data_classes: readonly string[];
  /** Non-secret name of the custody arrangement, never key material. */
  key_custody_ref: string;
}

/**
 * features/feature-52 FR-004: no custody arrangement, data classes, limit or
 * retention is decided (OWNER-EXPORT-001), so the bound policy names none and no
 * export is ever approved. A later profile replaces this provider.
 */
@Injectable()
export class CommMessageExportPolicy {
  current(): CommExportLimits | null {
    return null;
  }
}
