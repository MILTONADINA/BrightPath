import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import {
  medicalAudit,
  populatedMedicalFields,
  clearedMedicalFields,
} from './medical-records-audit.helper';
import { AuditService } from '../audit/audit.service';

describe('medical-records-audit.helper', () => {
  const audit = { logAwait: jest.fn(), log: jest.fn() };
  const facade = () => medicalAudit(audit as unknown as AuditService);
  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  afterEach(() => jest.clearAllMocks());

  describe('populatedMedicalFields', () => {
    it('lists only medical columns that actually hold data', () => {
      expect(
        populatedMedicalFields({
          blood_group: 'O+',
          genotype: null,
          known_allergies: '',
          disabilities: 'none',
          // not a medical column of student_medical_records
          id: 'mr1',
          tenant_id: 't1',
        }),
      ).toEqual(['blood_group', 'disabilities']);
    });

    it('tolerates a missing record (null/undefined)', () => {
      expect(populatedMedicalFields(null)).toEqual([]);
      expect(populatedMedicalFields(undefined)).toEqual([]);
    });

    it('counts a JSON immunization_status object as populated', () => {
      expect(
        populatedMedicalFields({ immunization_status: { bcg: true } }),
      ).toEqual(['immunization_status']);
    });
  });

  describe('clearedMedicalFields', () => {
    it('reports fields the caller explicitly blanked, not absent ones', () => {
      expect(
        clearedMedicalFields({
          known_allergies: null,
          current_medications: '',
          blood_group: 'A-',
        }),
      ).toEqual(['known_allergies', 'current_medications']);
    });

    it('is empty for an untouched payload', () => {
      expect(clearedMedicalFields({})).toEqual([]);
      expect(clearedMedicalFields(null)).toEqual([]);
    });
  });

  describe('read', () => {
    it('logs an AWAITED READ carrying the actor and category only', async () => {
      await facade().read(req, 'emergency-info', 's1');
      expect(audit.logAwait).toHaveBeenCalledWith({
        tenantId: 't1',
        userId: 'u1',
        resourceType: 'MedicalRecord',
        action: 'READ',
        resourceId: 's1',
        changes: { category: 'emergency-info' },
      });
      expect(audit.log).not.toHaveBeenCalled();
    });

    it('refuses a tenant-less principal with 403 and audits nothing', async () => {
      await expect(
        (async () => facade().read({} as never, 'tenant-wide-list'))(),
      ).rejects.toThrow(ForbiddenException);
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('refuses an actor-less principal with 401 and audits nothing', async () => {
      await expect(
        (async () =>
          facade().read(
            { user: { tenant_id: 't1' } } as never,
            'tenant-wide-list',
          ))(),
      ).rejects.toThrow(UnauthorizedException);
      expect(audit.logAwait).not.toHaveBeenCalled();
    });
  });

  describe('write', () => {
    it('marks a DELETE as an irreversible hard delete', async () => {
      await facade().write(req, 'DELETE', 's1', {
        blood_group: 'O+',
        medical_conditions: 'asthma',
      });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'DELETE',
          resourceId: 's1',
          changes: {
            fields: ['blood_group', 'medical_conditions'],
            hardDelete: true,
          },
        }),
      );
    });

    it('does NOT flag hardDelete on CREATE/UPDATE', async () => {
      await facade().write(req, 'CREATE', 's1', { blood_group: 'O+' });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE',
          changes: { fields: ['blood_group'] },
        }),
      );
    });

    it('does not report `cleared` for CREATE or DELETE (nothing was blanked)', async () => {
      const f = facade();
      await f.write(req, 'CREATE', 's1', { blood_group: 'O+', genotype: '' });
      await f.write(req, 'DELETE', 's1', {
        blood_group: 'O+',
        genotype: null,
      });
      expect(audit.logAwait.mock.calls[0][0].changes).toEqual({
        fields: ['blood_group'],
      });
      expect(audit.logAwait.mock.calls[1][0].changes).toEqual({
        fields: ['blood_group'],
        hardDelete: true,
      });
    });

    it('records blanked columns as `cleared` so an in-place wipe is traceable', async () => {
      await facade().write(req, 'UPDATE', 's1', { known_allergies: null });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          changes: { fields: [], cleared: ['known_allergies'] },
        }),
      );
    });

    it('never copies a medical VALUE into the audit payload', async () => {
      await facade().write(req, 'UPDATE', 's1', {
        known_allergies: 'penicillin',
        insurance_policy_number: 'POL-12345',
      });
      const payload = JSON.stringify(audit.logAwait.mock.calls[0][0]);
      expect(payload).not.toContain('penicillin');
      expect(payload).not.toContain('POL-12345');
      expect(payload).toContain('known_allergies');
    });
  });
});
