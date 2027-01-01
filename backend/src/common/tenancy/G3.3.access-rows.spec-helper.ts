import { SupabaseGuard } from '../../auth/supabase.guard';
import { LmsAccessGuard } from '../../lms/access-grants/access-guard';
import { accessJourney } from '../../lms/access-grants/access-journey.spec-helper';
import { LmsAccessController } from '../../lms/access-grants/lms-access.controller';
import {
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

export const proveAccess: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, LmsAccessGuard);
  requireHandler(route, LmsAccessController, 'list', 'draft', 'publish');
  return {
    actual: {
      guardian: await accessJourney('guardian_access'),
      accommodation: await accessJourney('accommodations'),
    },
    expected: {
      guardian: '403:200:2:403:403:403',
      accommodation: '403:200:2:403:403:403',
    },
  };
};
