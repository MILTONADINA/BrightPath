// INV-TENANCY-001: the class deactivation names the tenant on the class write,
// not only on the section cascade, so a foreign tenant's class id is refused
// and nothing is deactivated.
import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { softDeleteClassCascade } from './class-soft-delete.helper';

function db(classTenant: string) {
  const classes = scopedRowStore('classes', [
    { id: 'C1', tenant_id: classTenant, is_active: true },
  ]);
  const sections = scopedRowStore('class_sections', [
    { id: 'S1', class_id: 'C1', tenant_id: classTenant, is_active: true },
  ]);
  const client = { classes, class_sections: sections };
  const prisma = {
    ...client,
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(client)),
  };
  return { classes, sections, prisma: prisma as never };
}

describe('softDeleteClassCascade tenant predicate (INV-TENANCY-001)', () => {
  it('deactivates the caller tenant class and its sections', async () => {
    const { classes, sections, prisma } = db('tenant-a');
    await softDeleteClassCascade(prisma, 'C1', 'tenant-a');
    expect(classes.update).toHaveBeenCalledWith({
      where: { id: 'C1', tenant_id: 'tenant-a' },
      data: { is_active: false },
    });
    expect(classes.rows[0].is_active).toBe(false);
    expect(sections.rows[0].is_active).toBe(false);
  });

  it('refuses another tenant class with the same id and leaves it active', async () => {
    const { classes, sections, prisma } = db('tenant-b');
    await expect(
      softDeleteClassCascade(prisma, 'C1', 'tenant-a'),
    ).rejects.toMatchObject({ code: 'P2025' });
    expect(classes.rows[0].is_active).toBe(true);
    expect(sections.rows[0].is_active).toBe(true);
  });
});
