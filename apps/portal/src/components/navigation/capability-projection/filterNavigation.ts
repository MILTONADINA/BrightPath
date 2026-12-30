/**
 * Feature 41 FR-009 / FR-010 / US-41.5: navigation is a projection of
 * GET /me/capabilities.
 *
 * filterNavigation is pure. It returns ONLY entries whose atomic operation id
 * is in the admitted set of a ready, fresh projection. Role labels, role rank,
 * route classification rows, generated types and component existence are not
 * inputs and can never add an entry. A parent that is not admitted takes its
 * children with it. When the projection is loading, failed, unavailable
 * (RELEASE_AUTHORITY_UNAVAILABLE / RELEASE.OPERATION.DISABLED) or stale, the
 * result is an empty navigation plus the view-state explanation.
 */
import { viewDescriptor, type UxOutcome } from '@/components/states/view-state';
import type { CapabilityProjection, OperationBoundNavItem } from './capabilityProjection.types';
import { NAV_OPERATION_BINDINGS, openersAdmitted, opensRoute } from './navOperationBindings';
import { isProjectionStale } from './capabilityProjectionStore';
import { untrustedReadView } from './capabilityProjectionClient';
import { portalRouteInBuild } from '@/routes/release-profile-routes';

export interface FilteredNavigation<T> {
  items: T[];
  /**
   * Why there is nothing (or nothing more) to show: null only for a ready,
   * fresh projection. Loading uses the `loading` view state.
   */
  notice: UxOutcome | null;
}

export interface FilterNavigationOptions {
  bindings?: Readonly<Record<string, string>>;
  nowMs?: number;
  mode?: string;
  /** Opening reads per entry; the product table unless a test supplies one. */
  openers?: Readonly<Record<string, readonly string[] | null>>;
}

/** The operation id an entry opens: explicit id first, then the registry. */
export function operationIdOf(
  item: OperationBoundNavItem,
  bindings: Readonly<Record<string, string>> = NAV_OPERATION_BINDINGS,
): string | null {
  const explicit = item.operationId;
  if (typeof explicit === 'string' && explicit.length > 0) return explicit;
  const bound = Object.prototype.hasOwnProperty.call(bindings, item.href) ? bindings[item.href] : undefined;
  return typeof bound === 'string' && bound.length > 0 ? bound : null;
}

function filterAdmitted<T extends OperationBoundNavItem>(
  items: readonly T[],
  admitted: ReadonlySet<string>,
  bindings: Readonly<Record<string, string>>,
  mode?: string,
  openers?: FilterNavigationOptions['openers'],
): T[] {
  const out: T[] = [];
  for (const item of items) {
    if (!portalRouteInBuild(item.href, mode)) continue;
    const operationId = operationIdOf(item, bindings);
    if (!operationId || !opensRoute(item.href, operationId, admitted)) continue;
    if (!openersAdmitted(item.href, admitted, mode, openers)) continue;
    if (item.children && item.children.length > 0) {
      const children = filterAdmitted(item.children as T[], admitted, bindings, mode, openers);
      out.push({ ...item, children } as T);
    } else {
      out.push(item);
    }
  }
  return out;
}

export function filterNavigation<T extends OperationBoundNavItem>(
  navItems: readonly T[],
  projection: CapabilityProjection,
  options: FilterNavigationOptions = {},
): FilteredNavigation<T> {
  const bindings = options.bindings ?? NAV_OPERATION_BINDINGS;
  const nowMs = options.nowMs ?? Date.now();
  if (projection.status === 'loading') {
    return { items: [], notice: { ...viewDescriptor('loading'), outcome: 'unknown' } };
  }
  if (projection.status === 'unavailable') {
    return { items: [], notice: projection.view };
  }
  if (isProjectionStale(projection, nowMs)) {
    return { items: [], notice: untrustedReadView() };
  }
  const items = filterAdmitted(navItems, projection.admitted, bindings, options.mode, options.openers);
  return { items, notice: null };
}

/**
 * Signal `unadmitted UI capability exposure` (US-41.5): rendered entries the
 * projection does not admit. A correct surface always returns [].
 */
export function unadmittedNavigationExposures(
  rendered: readonly OperationBoundNavItem[],
  projection: CapabilityProjection,
  options: FilterNavigationOptions = {},
): string[] {
  const bindings = options.bindings ?? NAV_OPERATION_BINDINGS;
  const admitted =
    projection.status === 'ready' && !isProjectionStale(projection, options.nowMs ?? Date.now())
      ? projection.admitted
      : new Set<string>();
  const exposed: string[] = [];
  const walk = (list: readonly OperationBoundNavItem[]) => {
    for (const item of list) {
      const id = operationIdOf(item, bindings);
      const offered = portalRouteInBuild(item.href, options.mode) && openersAdmitted(item.href, admitted, options.mode, options.openers);
      if (!offered || !id || !opensRoute(item.href, id, admitted)) exposed.push(item.href);
      if (item.children) walk(item.children);
    }
  };
  walk(rendered);
  return exposed;
}
