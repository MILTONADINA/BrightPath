import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  actor,
  asPrisma,
  grant,
} from './tertiary-attendance-fixture.spec-helper';
import { lifecycleMock } from './tertiary-lifecycle-fake.spec-helper';
import { TertiaryLatePolicyService } from './tertiary-late-policy.service';

const source = (name: string) => readFileSync(join(__dirname, name), 'utf8');
const count = (text: string, fragment: RegExp) =>
  text.match(fragment)?.length ?? 0;

describe('SL-GRANT dependent writes recheck the grant in their transaction', () => {
  it('J147 a grant revoked after the first check writes nothing', async () => {
    const prisma = lifecycleMock();
    grant(prisma, 'tertiary.attendance.late_policy.configure');
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({ id: 'p' });
    prisma.raw.push(['AS current', [{ current: false }]]);
    const service = new TertiaryLatePolicyService(asPrisma(prisma));
    await expect(
      service.configure(actor(), '44444444-4444-4444-8444-444444444444', {
        intent_id: '77777777-7777-4777-8777-777777777777',
        base_version: 0,
        remove: true,
      }),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    expect(prisma.attendance_late_policies.create).not.toHaveBeenCalled();
  });

  it('J147 every capability-gated feature-86 transaction starts with the recheck', () => {
    const writers = readdirSync(__dirname)
      .filter((f) => /^tertiary-.*(service|helper)\.ts$/.test(f))
      .filter((f) => !f.endsWith('.spec-helper.ts'))
      .map((f) => ({ file: f, text: source(f) }))
      .filter(
        ({ text }) =>
          /(require|holds)TertiaryCapability\w*\(/.test(text) &&
          /prisma\.\$transaction\(async/.test(text),
      );
    expect(writers.length).toBeGreaterThanOrEqual(10);
    expect(
      writers
        .filter(
          ({ text }) =>
            count(text, /prisma\.\$transaction\(async/g) !==
            count(
              text,
              /\$transaction\(async \(tx\) => \{\s+await recheckTertiaryCapability\(/g,
            ),
        )
        .map(({ file }) => file),
    ).toEqual([]);
  });
});
