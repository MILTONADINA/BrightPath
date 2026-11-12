/**
 * Feature 41 FR-009 / FR-010 / US-41.5: local wire types for
 * GET /api/v1/me/capabilities.
 *
 * REPLACE ON REGENERATION: these mirror
 * backend/src/ux-journeys/dto/ux-journeys-capabilities.dto.ts
 * (UxJourneysCapabilityProjectionDto). The generated @brightpath/shared/api
 * operation for this route does not exist yet; once `swagger:export` and the
 * client generation have run, import the generated types instead and delete
 * the wire interfaces below. Generated files are never hand-edited.
 */
import type { UxOutcome } from '@/components/states/view-state';

export type CapabilityProjectionSurface = 'portal' | 'native' | 'pwa';

/** Mirrors UxJourneysCapabilityItemDto. */
export interface CapabilityItemWire {
  operation_id: string;
  release_state: 'ADMITTED';
  reason_code: string;
}

/** Mirrors UxJourneysPageMetaDto. */
export interface CapabilityPageMetaWire {
  limit: number;
  has_more: boolean;
  next_cursor: string | null;
  /** False is never rendered as empty: it fails closed. */
  complete: boolean;
}

/** Mirrors UxJourneysCapabilityProjectionDto. */
export interface CapabilityProjectionWire {
  release_state: 'ADMITTED' | 'AUTHORITY_UNAVAILABLE';
  reason_code: string;
  surface: CapabilityProjectionSurface;
  items: CapabilityItemWire[];
  meta: CapabilityPageMetaWire;
}

/**
 * Why a projection admits nothing. Every non-ready state renders an empty
 * navigation; the reason only selects the explanation.
 */
export type ProjectionFailure =
  | 'release_unavailable'
  | 'load_failed'
  | 'malformed'
  | 'incomplete'
  | 'stale'
  | 'no_context';

/**
 * Client-side projection state. Held in memory only (the DTO is not a signed
 * projection, so nothing is written to localStorage, IndexedDB or a service
 * worker cache).
 */
export type CapabilityProjection =
  | { status: 'loading' }
  | {
      status: 'ready';
      /** Admitted catalogue operation ids for the portal surface. */
      admitted: ReadonlySet<string>;
      fetchedAtMs: number;
    }
  | {
      status: 'unavailable';
      failure: ProjectionFailure;
      /** The view-state the explanation is rendered from (outcomeFromCode). */
      view: UxOutcome;
      atMs: number;
    };

/** A navigation entry that may carry its own atomic operation id. */
export interface OperationBoundNavItem {
  href: string;
  /** Explicit catalogue operation id; otherwise the binding registry is used. */
  operationId?: string;
  children?: OperationBoundNavItem[];
}
