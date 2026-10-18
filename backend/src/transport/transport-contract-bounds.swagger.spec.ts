import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as tripDtos from './dto/transport-trips.dto';
import { VehicleEvidenceDto } from './dto/transport.dto';

const MODEL_PROPERTIES = 'swagger/apiModelProperties';
type Meta = { minimum?: number; maximum?: number; pattern?: string };
const meta = (cls: { prototype: object }, name: string) =>
  Reflect.getMetadata(MODEL_PROPERTIES, cls.prototype, name) as Meta;

describe('transport published bounds match the enforced validators', () => {
  it.each([
    ['ListLimitQueryDto', tripDtos.ListLimitQueryDto],
    ['TodayTripsQueryDto', tripDtos.TodayTripsQueryDto],
    ['IncidentListQueryDto', tripDtos.IncidentListQueryDto],
    ['RouteVersionListQueryDto', tripDtos.RouteVersionListQueryDto],
  ])('%s.limit publishes minimum 1 and a maximum', (_n, cls) => {
    const limit = meta(cls, 'limit');
    expect(limit.minimum).toBe(1);
    expect(limit.maximum).toBeGreaterThan(1);
  });

  it.each([
    ['RecordIncidentDto', tripDtos.RecordIncidentDto, 'kind'],
    ['EscalateIncidentDto', tripDtos.EscalateIncidentDto, 'authority_class'],
    ['VehicleEvidenceDto', VehicleEvidenceDto, 'kind'],
  ])('%s publishes its token pattern', (_n, cls, field) => {
    const { pattern } = meta(cls, field);
    expect(pattern).toBeDefined();
    expect(new RegExp(pattern as string).test('breakdown')).toBe(true);
    expect(new RegExp(pattern as string).test('Bad Kind')).toBe(false);
  });
});

describe('prisma schema declares the identity keys the transport migration creates', () => {
  const root = join(__dirname, '..', '..');
  const schema = readFileSync(join(root, 'prisma', 'schema.prisma'), 'utf8');
  it.each([
    ['idx_organizations_tenant_org_identity', 'tenant_id, id'],
    ['idx_students_tenant_org_identity', 'tenant_id, organization_id, id'],
  ])('%s', (name, columns) => {
    expect(schema).toContain(`@@unique([${columns}], map: "${name}")`);
  });
});
