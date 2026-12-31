import { z } from 'zod';
import { backendApi } from '@/lib/api/backendApi';
import { unwrap } from '@/lib/api/auth/web-session-helpers';

/** The published SchoolStandingDto. */
const standingSchema = z.object({
  state: z.enum(['trial', 'paid', 'grace', 'read_only', 'restricted']),
  daysLeft: z.number().int().nonnegative(),
  trialEndsAt: z.iso.datetime({ offset: true }),
  mayWrite: z.boolean(),
});
export type SchoolStandingView = z.infer<typeof standingSchema>;

/** school-standing.controller.ts answers 404 with these codes: the runtime has
 * no standing, or this school holds no sign-up trial. Neither is a failed read. */
const NO_STANDING = new Set(['RELEASE.OPERATION.DISABLED', 'SCHOOL_STANDING_UNAVAILABLE']);

/** Null when there is no standing to report. The request names no school. */
export async function readSchoolStanding(): Promise<SchoolStandingView | null> {
  try {
    const response = await backendApi.get('/practice/school-standing');
    return standingSchema.parse(unwrap<unknown>(response.data));
  } catch (error) {
    const code = (error as { response?: { data?: { error?: { code?: unknown } } } } | null)
      ?.response?.data?.error?.code;
    if (typeof code === 'string' && NO_STANDING.has(code)) return null;
    throw error;
  }
}
