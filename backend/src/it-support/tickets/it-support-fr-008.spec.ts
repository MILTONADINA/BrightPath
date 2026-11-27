/**
 * FR-008 (BP-GLOBAL-AC-013): the operation/capability and ticket vocabularies
 * are defined once in the backend and published through DTO Swagger metadata
 * (so OpenAPI and the generated TS/Dart projections consume them unchanged).
 */
import { DECORATORS } from '@nestjs/swagger';
import {
  ALL_ICT_CAPABILITIES,
  ICT_OPERATION,
} from '../../common/capabilities/ict-support.capabilities';
import { IctSupportCreateTicketDto } from '../dto/create-ticket.dto';
import { IctSupportTicketDto } from '../dto/ict-ticket-response.dto';
import {
  ICT_TICKET_CATEGORIES,
  ICT_TICKET_PRIORITIES,
  ICT_TICKET_STATUSES,
} from '../dto/ict-ticket-vocabulary';
import { IctSupportUpdateTicketStatusDto } from '../dto/update-ticket-status.dto';

const prop = (cls: object, name: string) =>
  Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES,
    (cls as { prototype: object }).prototype,
    name,
  );

describe('FR-008 one backend vocabulary published through OpenAPI metadata', () => {
  it('status vocabulary is closed and excludes on_hold', () => {
    expect([...ICT_TICKET_STATUSES]).toEqual([
      'open',
      'in_progress',
      'resolved',
      'closed',
    ]);
    expect(ICT_TICKET_STATUSES as readonly string[]).not.toContain('on_hold');
  });

  it('DTO Swagger enums are the backend constants, with named enums', () => {
    expect(prop(IctSupportCreateTicketDto, 'category')).toMatchObject({
      enum: ICT_TICKET_CATEGORIES,
      enumName: 'IctTicketCategory',
    });
    expect(prop(IctSupportCreateTicketDto, 'priority')).toMatchObject({
      enum: ICT_TICKET_PRIORITIES,
      enumName: 'IctTicketPriority',
    });
    expect(prop(IctSupportUpdateTicketStatusDto, 'status')).toMatchObject({
      enum: ICT_TICKET_STATUSES,
      enumName: 'IctTicketStatus',
    });
    expect(prop(IctSupportTicketDto, 'status')).toMatchObject({
      enum: ICT_TICKET_STATUSES,
    });
  });

  it('nullable response fields are marked nullable', () => {
    for (const name of [
      'description',
      'assigned_to',
      'resolution_note',
      'resolution_evidence_class',
      'resolved_at',
    ]) {
      expect(prop(IctSupportTicketDto, name)).toMatchObject({ nullable: true });
    }
  });

  it('every catalogue operation names a capability from the vocabulary or none', () => {
    expect(Object.values(ICT_OPERATION).length).toBeGreaterThan(0);
    for (const op of Object.values(ICT_OPERATION)) {
      if (op.capability !== null)
        expect(ALL_ICT_CAPABILITIES).toContain(op.capability);
      expect(op.requirementRow).toMatch(/^BP-ICT-/);
    }
  });
});
