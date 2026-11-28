import { classifyCohortExportError } from '@/lib/cohort-exports/errors';
import type { ExportPageStateKind } from './ExportPageState';

export function exportPageStateFor(
  error: unknown,
  online: boolean,
): Exclude<ExportPageStateKind, 'loading' | 'empty'> {
  if (!online) return 'offline';
  const kind = classifyCohortExportError(error, online).kind;
  if (kind === 'offline') return 'offline';
  if (kind === 'denied' || kind === 'not_found' || kind === 'disabled' || kind === 'purpose_disabled') {
    return 'denied';
  }
  return 'error';
}
