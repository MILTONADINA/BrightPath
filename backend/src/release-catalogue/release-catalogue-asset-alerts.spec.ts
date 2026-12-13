import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AssetJourneyAlertsController } from '../assets/journeys/asj-alerts.controller';
import {
  ASSET_JOURNEY_ADMITTED_OPERATIONS,
  ASSET_JOURNEY_OPERATION_KEY,
  AssetJourneyAdmissionGuard,
} from '../assets/journeys/asj-admission.guard';
import { ALERT_RECIPIENT_ROLES } from '../assets/journeys/asj-alerts.helper';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { handlerBindings } from './release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

const ID = 'asset.alert.list';
const BINDING = 'GET /api/v1/assets/stores/alerts';
const controller = AssetJourneyAlertsController;
const handler = controller.prototype.list;

/** INV-AUTHZ-028 / INV-TRUTH-041: discovery is not release admission. */
describe('FR-016 stores alerts typed release-catalogue entry', () => {
  it('maps the controller operation to exactly one typed binding and its item-39 requirement', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) =>
        entry.catalogue_operation_id === ID || entry.binding === BINDING,
    );
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    expect(handlerBindings(controller, handler)).toEqual([BINDING]);
    expect(Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, handler)).toBe(ID);
    expect(entry).toMatchObject({
      catalogue_operation_id: ID,
      binding: BINDING,
      artifact_member: 'backend',
      requirement_id: 'BP-BLUEPRINT-0761-001',
      acceptance_ids: ['BP-BLUEPRINT-0761-AC-001'],
      operation_class: 'BUSINESS_HTTP',
      authentication_class: 'USER',
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      effect_class: 'NONE',
      idempotency: 'NONE',
      dependencies: [],
    });
    expect(validateCatalogueEntry(entry)).toEqual([]);
    expect(entry.gates).toEqual([
      'supabase-session',
      'asset-journey-admission',
      'school-administrator-role',
      'tenant-school-predicate',
      'read-only',
      'report-throttle',
      'manifest-admission',
    ]);
    expect(ALERT_RECIPIENT_ROLES).toEqual(['admin']);
    expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual([
      SupabaseGuard,
      AssetJourneyAdmissionGuard,
    ]);
  });

  it('keeps the catalogued read unadmitted by the real journey guard', () => {
    expect(ASSET_JOURNEY_ADMITTED_OPERATIONS.has(ID)).toBe(false);
    const context = new ExecutionContextHost([], controller, handler);
    const guard = new AssetJourneyAdmissionGuard(new Reflector());
    expect(() => guard.canActivate(context)).toThrow(
      'This operation is not enabled in the active release.',
    );
  });
});
