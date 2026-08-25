import { fetchAllRows, unwrapPage } from '../pagination';
import { backendApi } from '../backend-api-client';
import { mapFeeStructureRows, type RawFeeStructureListWireRow } from './fee-structure-row-mapper';

/** Exhaust the bounded fee catalog so selectors never treat page one as all. */
export async function fetchAllFeeStructures(academicYearId?: string, gradeLevelId?: string) {
  const rows = await fetchAllRows<RawFeeStructureListWireRow>(
    async (after) => {
      const response = await backendApi.get<RawFeeStructureListWireRow[]>(
        '/finance/fee-structures',
        {
          params: {
            academic_year_id: academicYearId,
            grade_level_id: gradeLevelId,
            limit: 100,
            ...(after ? { after } : {}),
          },
        }
      );
      const page = unwrapPage(response);
      if (typeof page.meta?.hasMore !== 'boolean') {
        throw new Error('Fee-structure pagination omitted authoritative completeness metadata');
      }
      return response;
    },
    { resource: 'Fee structures' }
  );
  return mapFeeStructureRows(rows);
}
