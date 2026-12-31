import {
  build,
  dto,
  offerId,
  requestAs,
  SCHOOL,
  TENANT,
} from './testing/admissions-capacity.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';

it('selects the capacity committed while reservation waits to enter its transaction', async () => {
  const { controller, double } = await build({ capacity: 3 });
  const transact = double.prisma.$transaction;
  let enter: () => void = () => undefined;
  let release: () => void = () => undefined;
  const entered = new Promise<void>((resolve) => {
    enter = resolve;
  });
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  jest.spyOn(double.prisma, '$transaction').mockImplementation(async (work) => {
    enter();
    await released;
    return transact(work);
  });
  const pending = controller.reserve(requestAs(TENANT), offerId(1), dto());
  await entered;
  const latest = double.tables.admission_capacity_versions[1];
  double.tables.admission_capacity_versions.push({
    ...latest,
    id: 'capacity-v3',
    version: 3,
    capacity: 1,
  });
  release();
  const result = await pending;
  expect(result.capacity_version_id).toBe('capacity-v3');
  expect(result.slot_no).toBe(1);
});

it('does not replay a reservation selected from another school', async () => {
  const { controller, double } = await build({ capacity: 3 });
  const foreign = {
    id: 'foreign-reservation',
    tenant_id: TENANT,
    organization_id: '20000000-0000-0000-0000-00000000f006',
    intent_id: dto().intent_id,
    offer_id: offerId(1),
    programme_id: dto().programme_id,
    period_id: dto().period_id,
    state: 'RELEASED',
    slot_no: 1,
  };
  double.tables.admission_capacity_reservations.push(foreign);
  await expect(
    controller.reserve(requestAs(TENANT), offerId(1), dto()),
  ).rejects.toMatchObject({
    code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
  });
  expect(double.tables.admission_capacity_reservations).toEqual([foreign]);
  expect(foreign.organization_id).not.toBe(SCHOOL);
});

it('waits for the shared school lock before reading capacity and records its exact scope', async () => {
  const { controller, double } = await build({ capacity: 3 });
  const transaction = jest.spyOn(double.prisma, '$transaction');
  let acquired: () => void = () => undefined;
  let waiting: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => {
    acquired = resolve;
  });
  const entered = new Promise<void>((resolve) => {
    waiting = resolve;
  });
  double.prisma.$queryRaw.mockImplementation(async () => {
    waiting();
    await wait;
    return [{ id: SCHOOL }];
  });
  const read = jest.spyOn(
    double.prisma.admission_capacity_versions,
    'findFirst',
  );
  const pending = controller.reserve(requestAs(TENANT), offerId(1), dto());
  await entered;
  expect(read).not.toHaveBeenCalled();
  double.tables.admission_capacity_versions.push({
    ...double.tables.admission_capacity_versions[1],
    id: 'capacity-v3',
    version: 3,
    capacity: 0,
  });
  acquired();
  await expect(pending).rejects.toMatchObject({
    code: ErrorCode.ADMISSIONS_CAPACITY_EXHAUSTED,
  });
  const [sql, tenantId, schoolId] = double.prisma.$queryRaw.mock.calls[0];
  expect(sql.join('?')).toContain('FOR UPDATE');
  expect(sql.join('?')).toContain('tenant_id = ?::uuid AND id = ?::uuid');
  expect([tenantId, schoolId]).toEqual([TENANT, SCHOOL]);
  expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: 'ReadCommitted',
  });
  expect(double.tables.admission_capacity_reservations).toEqual([]);
});

it('refuses an inactive or absent school after acquiring no lock', async () => {
  const { controller, double, audit } = await build({ capacity: 3 });
  double.prisma.$queryRaw.mockResolvedValue([]);
  await expect(
    controller.reserve(requestAs(TENANT), offerId(1), dto()),
  ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  expect(double.tables.admission_capacity_reservations).toEqual([]);
  expect(audit.logAwait).not.toHaveBeenCalled();
});
