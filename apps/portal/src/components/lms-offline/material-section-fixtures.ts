/**
 * Shared GET routing for the MaterialOfflineSection row tests (feature 69;
 * not a test file itself).
 */
import type { Mock } from 'vitest';
import { httpError, MATERIAL_ID } from '@/tests/components/lms-offline/lms-offline-test-utils';

export const MB = 1024 * 1024;
export const H264 = { id: 'rep-h264', codec: 'h264', container: 'mp4', byte_size: 12 * MB, measured_compatible: true };
export const HEVC = { id: 'rep-hevc', codec: 'hevc', container: 'mp4', byte_size: 7 * MB, measured_compatible: false };

/** A decoder probe that answers "probably" only for H.264 (no HEVC decoder). */
export const h264Only = (mime: string) => (mime.includes('avc1') ? 'probably' : '');

export interface RouteOptions {
  printEnabled?: boolean;
  claimsFail?: boolean;
  representations?: Record<string, unknown>;
}

export function routeSectionGets(get: Mock, opts: RouteOptions = {}) {
  get.mockImplementation((url: string) => {
    if (url === '/release/lms-claims') {
      if (opts.claimsFail) return Promise.reject(httpError(404, 'RELEASE.OPERATION.DISABLED'));
      return Promise.resolve({
        data: {
          profile_id: 'FIRST_SCHOOL_PORTAL_V1',
          claims: [
            { operation: 'lms.material.print', verified: false, enabled: opts.printEnabled === true, production_ready: false, blockers: [] },
          ],
          journeys: [],
        },
      });
    }
    if (url === `/lms/materials/${MATERIAL_ID}/representations`) {
      return Promise.resolve({
        data: opts.representations ?? {
          items: [HEVC, H264],
          chosen_id: H264.id,
          download_offered: false,
          text_alternative_ref: 'tx-1',
        },
      });
    }
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}
