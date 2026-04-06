const fs = require('fs');

function appendTests(filePath, tests) {
  let content = fs.readFileSync(filePath, 'utf8');
  const lastIdx = content.lastIndexOf('});');
  if (lastIdx === -1) { console.error('No closing }); in', filePath); return; }
  content = content.slice(0, lastIdx) + tests + '\n});' + content.slice(lastIdx + 3);
  fs.writeFileSync(filePath, content);
  console.log('Appended to', filePath);
}

// SETTINGS
appendTests('src/settings/settings.service.spec.ts', `
  describe('findAISettings with featureKey', () => {
    it('should include feature_key when provided', async () => {
      mockPrismaService.ai_settings.findMany.mockResolvedValue([]);
      await service.findAISettings('tenant-1', 'ai_grading');
      expect(mockPrismaService.ai_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1', feature_key: 'ai_grading' } }),
      );
    });
  });
  describe('upsertAISettings defaults', () => {
    it('should default is_enabled/settings/usage_limits', async () => {
      mockPrismaService.ai_settings.upsert.mockResolvedValue({ id: 'ai-1' });
      await service.upsertAISettings('tenant-1', 'chat', {});
      expect(mockPrismaService.ai_settings.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ create: expect.objectContaining({ is_enabled: false, settings: {}, usage_limits: {} }) }),
      );
    });
  });
  describe('upsertAdmissionNumberSettings defaults', () => {
    it('should use all defaults for empty data', async () => {
      mockPrismaService.admission_number_settings.upsert.mockResolvedValue({ id: 'a1' });
      await service.upsertAdmissionNumberSettings('tenant-1', {});
      expect(mockPrismaService.admission_number_settings.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ create: expect.objectContaining({ prefix: '', suffix: '', start_number: 1, current_number: 1, padding: 4, format: 'PREFIX-NUMBER' }) }),
      );
    });
  });
  describe('getNextAdmissionNumber branches', () => {
    it('should return 0001 when no settings', async () => {
      mockPrismaService.admission_number_settings.findUnique.mockResolvedValue(null);
      expect(await service.getNextAdmissionNumber('tenant-1')).toBe('0001');
    });
    it('should handle null current_number/padding/prefix/suffix', async () => {
      mockPrismaService.admission_number_settings.findUnique.mockResolvedValue({ current_number: null, padding: null, prefix: null, suffix: null });
      mockPrismaService.admission_number_settings.update.mockResolvedValue({});
      expect(await service.getNextAdmissionNumber('tenant-1')).toBe('0001');
    });
    it('should use prefix and suffix', async () => {
      mockPrismaService.admission_number_settings.findUnique.mockResolvedValue({ current_number: 42, padding: 5, prefix: 'STU-', suffix: '-2025' });
      mockPrismaService.admission_number_settings.update.mockResolvedValue({});
      expect(await service.getNextAdmissionNumber('tenant-1')).toBe('STU-00042-2025');
    });
  });
  describe('upsertSmsSettings branches', () => {
    it('should update existing', async () => {
      mockPrismaService.sms_settings.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.sms_settings.update.mockResolvedValue({ id: 's1' });
      await service.upsertSmsSettings('tenant-1', { provider: 'at', api_key: 'k', sender_id: 'BP', is_active: true, daily_limit: 500 });
      expect(mockPrismaService.sms_settings.update).toHaveBeenCalled();
    });
    it('should create new with defaults', async () => {
      mockPrismaService.sms_settings.findFirst.mockResolvedValue(null);
      mockPrismaService.sms_settings.create.mockResolvedValue({ id: 's2' });
      await service.upsertSmsSettings('tenant-1', { provider: 'twilio' });
      expect(mockPrismaService.sms_settings.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ api_key_encrypted: null, sender_id: null, is_active: false, daily_limit: 1000 }) }),
      );
    });
  });
  describe('upsertMpesaSettings branches', () => {
    it('should update existing', async () => {
      mockPrismaService.mpesa_settings.findFirst.mockResolvedValue({ id: 'm1' });
      mockPrismaService.mpesa_settings.update.mockResolvedValue({ id: 'm1' });
      await service.upsertMpesaSettings('tenant-1', { consumer_key: 'k', consumer_secret: 's', passkey: 'pk', environment: 'prod', shortcode: '123' });
      expect(mockPrismaService.mpesa_settings.update).toHaveBeenCalled();
    });
    it('should create new with defaults', async () => {
      mockPrismaService.mpesa_settings.findFirst.mockResolvedValue(null);
      mockPrismaService.mpesa_settings.create.mockResolvedValue({ id: 'm2' });
      await service.upsertMpesaSettings('tenant-1', { consumer_key: 'k', consumer_secret: 's' });
      expect(mockPrismaService.mpesa_settings.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ passkey: null, environment: 'sandbox', shortcode: null }) }),
      );
    });
  });
  describe('upsertWhatsappSettings branches', () => {
    it('should update existing', async () => {
      mockPrismaService.whatsapp_settings.findFirst.mockResolvedValue({ id: 'w1' });
      mockPrismaService.whatsapp_settings.update.mockResolvedValue({ id: 'w1' });
      await service.upsertWhatsappSettings('tenant-1', { provider: 'meta', api_key: 'k', phone_number_id: 'p', business_account_id: 'b', is_active: true });
      expect(mockPrismaService.whatsapp_settings.update).toHaveBeenCalled();
    });
    it('should create new with defaults', async () => {
      mockPrismaService.whatsapp_settings.findFirst.mockResolvedValue(null);
      mockPrismaService.whatsapp_settings.create.mockResolvedValue({ id: 'w2' });
      await service.upsertWhatsappSettings('tenant-1', {});
      expect(mockPrismaService.whatsapp_settings.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ provider: 'meta', api_key_encrypted: null, phone_number_id: null, business_account_id: null, is_active: false }) }),
      );
    });
  });
`);

// ADVANCED ANALYTICS
appendTests('src/analytics/advanced-analytics.service.spec.ts', `
  describe('getPerformanceTrends branches', () => {
    it('should return empty when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      expect(await service.getPerformanceTrends('bad')).toEqual([]);
    });
    it('should filter by studentId', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrismaService.grades.findMany.mockResolvedValue([]);
      await service.getPerformanceTrends('u1', 's1');
      expect(mockPrismaService.grades.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ student_id: 's1' }) }));
    });
    it('should skip null course_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrismaService.grades.findMany.mockResolvedValue([{ marks_obtained: 80, created_at: new Date('2025-01-15'), assessments: { course_id: null } }]);
      expect(await service.getPerformanceTrends('u1')).toHaveLength(0);
    });
    it('should detect improving trend', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrismaService.grades.findMany.mockResolvedValue([
        { marks_obtained: 50, created_at: new Date('2025-01-15'), assessments: { course_id: 'c1', courses: { course_name: 'Math' } } },
        { marks_obtained: 90, created_at: new Date('2025-02-15'), assessments: { course_id: 'c1', courses: { course_name: 'Math' } } },
      ]);
      expect((await service.getPerformanceTrends('u1'))[0].trend).toBe('improving');
    });
    it('should detect declining trend', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrismaService.grades.findMany.mockResolvedValue([
        { marks_obtained: 90, created_at: new Date('2025-01-15'), assessments: { course_id: 'c1', courses: { course_name: 'Math' } } },
        { marks_obtained: 30, created_at: new Date('2025-02-15'), assessments: { course_id: 'c1', courses: { course_name: 'Math' } } },
      ]);
      expect((await service.getPerformanceTrends('u1'))[0].trend).toBe('declining');
    });
  });
  describe('getStudentsAtRisk branches', () => {
    it('should return empty when no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      expect(await service.getStudentsAtRisk('bad')).toEqual([]);
    });
    it('should classify high risk', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrismaService.students.findMany.mockResolvedValue([{ id: 's1', admission_number: 'A01', profiles: null }]);
      mockPrismaService.grades.findMany.mockResolvedValue([{ student_id: 's1', marks_obtained: 30, created_at: new Date() }]);
      mockPrismaService.attendance_entries.findMany.mockResolvedValue([{ student_id: 's1', status: 'absent', created_at: new Date() }]);
      expect((await service.getStudentsAtRisk('u1'))[0].riskLevel).toBe('high');
    });
  });
  describe('getStudentEngagement branches', () => {
    it('should return zeros when no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      expect((await service.getStudentEngagement('bad')).attendance.score).toBe(0);
    });
    it('should return zeros when no students', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrismaService.students.findMany.mockResolvedValue([]);
      expect((await service.getStudentEngagement('u1')).attendance.score).toBe(0);
    });
  });
  describe('getAdvancedAnalytics no user', () => {
    it('should return null when no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      expect(await service.getAdvancedAnalytics('bad')).toBeNull();
    });
  });
  describe('getClassPerformanceComparison branches', () => {
    it('should handle null class_section_id', async () => {
      mockPrismaService.class_sections = { findMany: jest.fn().mockResolvedValue([{ id: 'cs1', name: 'A' }]) };
      mockPrismaService.grades.findMany.mockResolvedValue([{ student_id: 's1', marks_obtained: 80, assessments: { class_section_id: null, max_marks: 100 } }]);
      expect((await service.getClassPerformanceComparison('u1', 'ay1'))[0].averagePerformance).toBe(0);
    });
  });
`);

// ATTENDANCE
appendTests('src/attendance/attendance.service.spec.ts', `
  describe('createRecord user not found', () => {
    it('should throw when user not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.createRecord('bad', { class_id: 'c1', date: '2025-01-01' })).rejects.toThrow();
    });
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.createRecord('u1', { class_id: 'c1', date: '2025-01-01' })).rejects.toThrow();
    });
  });
  describe('upsertEntry branches', () => {
    it('should update existing entry', async () => {
      const tx = { attendance_entries: { findFirst: jest.fn().mockResolvedValue({ id: 'ae1' }), update: jest.fn().mockResolvedValue({ id: 'ae1' }), create: jest.fn() } };
      mockPrismaService.$transaction.mockImplementation(async (fn) => fn(tx));
      await service.upsertEntry({ attendance_record_id: 'ar1', student_id: 's1', status: 'present' }, 'tenant-1');
      expect(tx.attendance_entries.update).toHaveBeenCalled();
    });
    it('should create new entry', async () => {
      const tx = { attendance_entries: { findFirst: jest.fn().mockResolvedValue(null), update: jest.fn(), create: jest.fn().mockResolvedValue({ id: 'ae2' }) } };
      mockPrismaService.$transaction.mockImplementation(async (fn) => fn(tx));
      await service.upsertEntry({ attendance_record_id: 'ar1', student_id: 's1', status: 'absent' }, 'tenant-1');
      expect(tx.attendance_entries.create).toHaveBeenCalled();
    });
  });
  describe('validateStudentEnrollments branches', () => {
    it('should return early for empty ids', async () => {
      await service.validateStudentEnrollments([], 'c1', 'tenant-1');
      expect(mockPrismaService.student_enrollments.findMany).not.toHaveBeenCalled();
    });
    it('should throw when students not enrolled', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([{ student_id: 's1' }]);
      await expect(service.validateStudentEnrollments(['s1', 's2'], 'c1', 'tenant-1')).rejects.toThrow();
    });
  });
  describe('bulkUpsertEntries empty', () => {
    it('should return empty for empty data', async () => {
      expect(await service.bulkUpsertEntries([], 'tenant-1')).toEqual([]);
    });
  });
  describe('findAllRecords date branches', () => {
    it('should use exact date', async () => {
      mockUserProfile('tenant-1');
      mockPrismaService.attendance_records.findMany.mockResolvedValue([]);
      mockPrismaService.attendance_records.count.mockResolvedValue(0);
      await service.findAllRecords('user-1', 'c1', new Date('2025-06-15'));
      expect(mockPrismaService.attendance_records.findMany).toHaveBeenCalled();
    });
    it('should use date range', async () => {
      mockUserProfile('tenant-1');
      mockPrismaService.attendance_records.findMany.mockResolvedValue([]);
      mockPrismaService.attendance_records.count.mockResolvedValue(0);
      await service.findAllRecords('user-1', undefined, undefined, new Date('2025-01-01'), new Date('2025-12-31'));
      expect(mockPrismaService.attendance_records.findMany).toHaveBeenCalled();
    });
    it('should throw when user not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.findAllRecords('bad')).rejects.toThrow();
    });
  });
  describe('updateRecord not found', () => {
    it('should throw', async () => {
      mockPrismaService.attendance_records.findFirst.mockResolvedValue(null);
      await expect(service.updateRecord('bad', {}, 'tenant-1')).rejects.toThrow();
    });
  });
  describe('removeRecord not found', () => {
    it('should throw', async () => {
      mockPrismaService.attendance_records.findFirst.mockResolvedValue(null);
      await expect(service.removeRecord('bad', 'tenant-1')).rejects.toThrow();
    });
  });
  describe('getStudentStats user not found', () => {
    it('should throw', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.getStudentStats('bad', 's1')).rejects.toThrow();
    });
  });
  describe('getClassStats user not found', () => {
    it('should throw', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.getClassStats('bad', 'c1')).rejects.toThrow();
    });
  });
  describe('getSchoolStats user not found', () => {
    it('should throw', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.getSchoolStats('bad')).rejects.toThrow();
    });
  });
  describe('getTeacherStats user not found', () => {
    it('should throw', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.getTeacherStats('bad', 't1')).rejects.toThrow();
    });
  });
  describe('markBulkAttendance user not found', () => {
    it('should throw', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.markBulkAttendance('bad', 'c1', new Date(), ['s1'], 'present')).rejects.toThrow();
    });
  });
  describe('getTrends user not found', () => {
    it('should throw', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.getTrends('bad')).rejects.toThrow();
    });
  });
`);

// PARENTS
appendTests('src/parents/parents.service.spec.ts', `
  describe('getParentChildrenActive branches', () => {
    it('should filter out students without enrollments and fallback name', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        { student_id: 's1', students: { profiles: null, first_name: 'John', last_name: 'Doe', admission_number: 'A01', student_enrollments: [] } },
        { student_id: 's2', students: { profiles: { full_name: 'Jane' }, first_name: null, last_name: null, admission_number: 'A02', student_enrollments: [{ id: 'e1' }] } },
      ]);
      const result = await service.getParentChildrenActive('tenant-1', 'parent-1');
      expect(result).toHaveLength(1);
      expect(result[0].full_name).toBe('Jane');
    });
    it('should use first+last when profiles null', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        { student_id: 's1', students: { profiles: null, first_name: 'John', last_name: 'Doe', admission_number: 'A01', student_enrollments: [{ id: 'e1' }] } },
      ]);
      const result = await service.getParentChildrenActive('tenant-1', 'parent-1');
      expect(result[0].full_name).toBe('John Doe');
    });
  });
  describe('grantConsent branches', () => {
    it('should update existing consent', async () => {
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({ id: 'c1' });
      mockPrismaService.parental_consents.update.mockResolvedValue({ id: 'c1' });
      await service.grantConsent('tenant-1', 'parent-1', 's1', 'photo', true);
      expect(mockPrismaService.parental_consents.update).toHaveBeenCalled();
    });
    it('should create new when none exists', async () => {
      mockPrismaService.parental_consents.findFirst.mockResolvedValue(null);
      mockPrismaService.parental_consents.create.mockResolvedValue({ id: 'c1' });
      await service.grantConsent('tenant-1', 'parent-1', 's1', 'photo', false);
      expect(mockPrismaService.parental_consents.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ granted: false, granted_at: null }) }),
      );
    });
  });
  describe('getStudentClassInfo branches', () => {
    it('should return null when no enrollment', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
      expect(await service.getStudentClassInfo('tenant-1', 's1')).toBeNull();
    });
  });
  describe('respondToConsent not found', () => {
    it('should throw when consent not found', async () => {
      mockPrismaService.parental_consents.findFirst.mockResolvedValue(null);
      await expect(service.respondToConsent('tenant-1', 'bad', 'approved')).rejects.toThrow();
    });
  });
`);

console.log('All remaining tests appended');
