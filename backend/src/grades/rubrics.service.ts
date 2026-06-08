import { Injectable } from '@nestjs/common';

/**
 * Grading rubric row shape mirrored from the portal's
 * Database['public']['Tables']['grading_rubrics']['Row'] contract.
 */
export interface GradingRubric {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  max_points: number;
  is_active: boolean;
  is_template: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * RubricsService — backs GET /rubrics.
 *
 * There is no `grading_rubrics` table in the Prisma schema yet, so this
 * returns a well-formed EMPTY list (the exact shape the portal expects)
 * rather than inventing a table/migration. The portal renders its empty
 * state from this. When the table lands, swap the body for a real query.
 */
@Injectable()
export class RubricsService {
  // eslint-disable-next-line @typescript-eslint/require-await
  async listRubrics(
    _tenantId: string,
    _activeOnly?: boolean,
  ): Promise<GradingRubric[]> {
    return [];
  }
}
