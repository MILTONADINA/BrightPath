/**
 * Feature 41 FR-009 / FR-010: the sidebar's navigation source.
 *
 * useRoleNavigation still produces the candidate entries (labels, icons and
 * hrefs), but its role- and route-based selection is NOT authority: every
 * candidate then passes filterNavigation against the live projection, so a
 * role label or a route-classification row can only ever remove entries,
 * never add one. The role label is returned for display only.
 */
import { useMemo } from 'react';
import AccessibilityNewIcon from '@mui/icons-material/AccessibilityNew';
import { useRoleNavigation } from '@/hooks/useRoleNavigation';
import type { NavItem } from '@/hooks/useRoleNavigation';
import type { UxOutcome } from '@/components/states/view-state';
import { filterNavigation } from './filterNavigation';
import { EXAM_ACCOMMODATIONS } from './navOperationBindings';
import { useCapabilityProjection } from './useCapabilityProjection';

export type ProjectedNavItem = NavItem & { operationId?: string };

export interface ProjectedNavigation {
  navigationItems: ProjectedNavItem[];
  /** Display only; never selects items, a dashboard or a data scope. */
  primaryRole: string | null | undefined;
  /** Explanation when no entry may be shown; null when the projection is usable. */
  notice: UxOutcome | null;
  /** True when the projection was usable (an empty list then means "nothing admitted"). */
  projectionUsable: boolean;
}

export function useProjectedNavigation(): ProjectedNavigation {
  const { navigationItems: candidates, primaryRole } = useRoleNavigation();
  const projection = useCapabilityProjection();
  return useMemo(() => {
    const { items, notice } = filterNavigation<ProjectedNavItem>(
      [
        ...candidates,
        { label: 'Exam accommodations', ...EXAM_ACCOMMODATIONS, icon: AccessibilityNewIcon },
      ],
      projection
    );
    return {
      navigationItems: items,
      primaryRole,
      notice,
      projectionUsable: notice === null,
    };
  }, [candidates, projection, primaryRole]);
}
