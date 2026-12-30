import { SCOPE } from './employment-case-shape.spec-helper';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import {
  employmentWorld,
  shapeEncryption,
} from './employment-relationships-shape.spec-helper';
import { TENANT } from './staff-memory-prisma.spec-helper';

/** AS-HA-AC12: the employment list names the person, so a picker needs no id. */
describe('AS-HA-AC12 employment list carries staff_name', () => {
  const list = async (profileTenant: string, fullName: string) => {
    const { db, create, newIntent } = employmentWorld();
    await create(newIntent());
    const userId = newIntent();
    // The stored rows, not the copies `seed` returns.
    Object.assign(db.rows('staff')[0], { user_id: userId });
    db.seed('profiles', {
      id: userId,
      tenant_id: profileTenant,
      full_name: fullName,
    });
    const reads = new EmploymentRelationshipsReadService(
      db.client(),
      shapeEncryption(),
    );
    return (await reads.list(TENANT, SCOPE, {}, [])).data[0];
  };

  it('reads the recorded name under the tenant', async () => {
    const item = await list(TENANT, 'Proof Subject');
    expect(item).toMatchObject({ staff_name: 'Proof Subject' });
  });

  it("never reads another tenant's profile name", async () => {
    const item = await list(
      '99999999-9999-4999-8999-999999999999',
      'Someone Else',
    );
    expect(item.staff_name).not.toBe('Someone Else');
  });
});
