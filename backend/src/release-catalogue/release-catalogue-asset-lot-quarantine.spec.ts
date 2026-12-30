import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AssetStockLedgerController } from '../assets/asset-stock-ledger.controller';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RESPONSE_DTO_KEY } from '../common/validation/response-projection';
import { AssetStockExpiredLotQuarantineResultDto } from '../assets/dto/asset-stock-write-response.dto';
import { handlerBindings } from './release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

const ID = 'asset.stock.lot.quarantine_expired';
const BINDING = 'POST /api/v1/assets/stores/lots/quarantine-expired';
const controller = AssetStockLedgerController;
const handler = controller.prototype.quarantineExpiredLot;

/** INV-AUTHZ-028 / INV-TRUTH-041: a typed entry is discovery, not admission. */
describe('FR-012 expired-lot quarantine typed release-catalogue entry', () => {
  it('maps the controller operation to exactly one typed binding and its lot-expiry requirement', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) =>
        entry.catalogue_operation_id === ID || entry.binding === BINDING,
    );
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    expect(handlerBindings(controller, handler)).toEqual([BINDING]);
    expect(entry).toMatchObject({
      catalogue_operation_id: ID,
      binding: BINDING,
      artifact_member: 'backend',
      requirement_id: 'BP-BLUEPRINT-0764-001',
      acceptance_ids: ['BP-BLUEPRINT-0764-AC-001'],
      operation_class: 'BUSINESS_HTTP',
      authentication_class: 'USER',
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      dependencies: [],
      client_versions: [],
    });
    expect(validateCatalogueEntry(entry)).toEqual([]);
    expect(entry.gates).toEqual([
      'supabase-session',
      'school-role-scope',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ]);
  });

  it('authenticates the session and projects the response onto its published DTO', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual([
      SupabaseGuard,
      RolesGuard,
    ]);
    expect(Reflect.getMetadata(RESPONSE_DTO_KEY, handler)).toBe(
      AssetStockExpiredLotQuarantineResultDto,
    );
  });
});
