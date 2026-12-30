import { isNonReleaseBuildMode } from '@/routes/release-profile-routes';
import { openersAdmitted } from './navOperationBindings';
import { useCapabilityProjection } from './useCapabilityProjection';

/** For menus that do not go through filterNavigation (FR-010.a, ledger BM-209). */
export function useMenuOpeners(): (href: string) => boolean {
  const projection = useCapabilityProjection(!isNonReleaseBuildMode());
  const admitted = projection.status === 'ready' ? projection.admitted : null;
  return (href) => openersAdmitted(href, admitted);
}
