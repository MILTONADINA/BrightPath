import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  AlumniDonationPageQueryDto,
  AlumniEventPageQueryDto,
} from '../alumni/dto/alumni-collection-page-query.dto';
import * as AttendanceDtos from '../attendance/dto';
import { AttendanceSessionsQueryDto } from '../attendance/dto/attendance-session.dto';
import { MarkableAttendanceClassesQueryDto } from '../attendance/dto/markable-attendance-classes.dto';
import { CommunicationPageQueryDto } from '../communication/dto/communication-page-query.dto';
import { SmsMessagesQueryDto } from '../communication/sms/dto/sms-messages-query.dto';
import { ListMedicalRecordsQueryDto } from '../medical-records/dto/list-medical-records-query.dto';
import { ListEventAttendeesQueryDto } from '../misc/dto/list-event-attendees-query.dto';
import { OwnerDirectoryPageQueryDto } from '../owner/dto/owner-directory-page-query.dto';
import {
  ParentConsentBatchDto,
  ParentConsentDecisionDto,
} from '../parents/dto/parent-consent-batch.dto';
import { ListTransportDriversQueryDto } from '../transport/dto/list-transport-drivers-query.dto';
import { TransportRouteListQueryDto } from '../transport/dto/transport-route-list-query.dto';
import { ProfileRolePageQueryDto } from '../users/dto/profile-role-page.dto';

const uuid = '11111111-1111-4111-8111-111111111111';

describe('cross-domain query DTO transform contracts', () => {
  it('transforms and validates alumni donation paging filters', () => {
    const dto = plainToInstance(AlumniDonationPageQueryDto, {
      alumniId: uuid,
      after: 'opaque',
      limit: '25',
      year: '2026',
    });

    expect(dto).toMatchObject({
      alumniId: uuid,
      after: 'opaque',
      limit: 25,
      year: 2026,
    });
    expect(validateSync(dto)).toHaveLength(0);

    const invalid = plainToInstance(AlumniDonationPageQueryDto, {
      limit: '0',
      year: '1899',
    });
    expect(
      validateSync(invalid)
        .map(({ property }) => property)
        .sort(),
    ).toEqual(['limit', 'year']);
  });

  it('maps only the true alumni-event flag to true', () => {
    const yes = plainToInstance(AlumniEventPageQueryDto, {
      upcoming: 'true',
    });
    const no = plainToInstance(AlumniEventPageQueryDto, {
      upcoming: 'false',
    });

    expect(yes.upcoming).toBe(true);
    expect(no.upcoming).toBe(false);
    expect(validateSync(yes)).toHaveLength(0);
    expect(validateSync(no)).toHaveLength(0);
  });

  it('exercises the attendance DTO barrel and its numeric transforms', () => {
    expect(AttendanceDtos.AttendanceRecordsQueryDto).toBeDefined();
    expect(AttendanceDtos.AttendanceSessionsQueryDto).toBeDefined();
    expect(AttendanceDtos.MarkableAttendanceClassDto).toBeDefined();
    expect(AttendanceDtos.MarkableAttendanceClassesMetaDto).toBeDefined();
    expect(AttendanceDtos.MarkableAttendanceClassesQueryDto).toBeDefined();
    expect(AttendanceDtos.MarkableAttendanceClassesResponseDto).toBeDefined();

    const markable = plainToInstance(MarkableAttendanceClassesQueryDto, {
      page: '2',
      limit: '75',
    });
    const sessions = plainToInstance(AttendanceSessionsQueryDto, {
      limit: '33',
    });

    expect(markable).toMatchObject({ page: 2, limit: 75 });
    expect(sessions.limit).toBe(33);
    // G4.2: markable classes refuse live offset page jumping (page max 1);
    // later pages are reached only through next_cursor.
    expect(
      validateSync(markable)
        .map(({ property }) => property)
        .sort(),
    ).toEqual(['page']);
    expect(validateSync(sessions)).toHaveLength(0);
  });

  it('preserves invalid attendance page bounds for validation to reject', () => {
    const dto = plainToInstance(MarkableAttendanceClassesQueryDto, {
      page: '0',
      limit: '101',
    });

    expect(
      validateSync(dto)
        .map(({ property }) => property)
        .sort(),
    ).toEqual(['limit', 'page']);
  });

  it('transforms transport driver paging and validates search filters', () => {
    const dto = plainToInstance(ListTransportDriversQueryDto, {
      page: '3',
      limit: '40',
      status: 'active',
      search: 'Ada',
    });

    expect(dto).toMatchObject({
      page: 3,
      limit: 40,
      status: 'active',
      search: 'Ada',
    });
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('parses explicit transport activity booleans without coercing junk', () => {
    const active = plainToInstance(TransportRouteListQueryDto, {
      active: 'true',
      organizationId: uuid,
    });
    const inactive = plainToInstance(TransportRouteListQueryDto, {
      active: 'false',
    });
    const invalid = plainToInstance(TransportRouteListQueryDto, {
      active: 'yes',
    });

    expect(active.active).toBe(true);
    expect(inactive.active).toBe(false);
    expect(validateSync(active)).toHaveLength(0);
    expect(validateSync(inactive)).toHaveLength(0);
    expect(
      validateSync(invalid).some(({ property }) => property === 'active'),
    ).toBe(true);
  });

  it('transforms medical and event-attendee page numbers', () => {
    const medical = plainToInstance(ListMedicalRecordsQueryDto, {
      page: '2',
      limit: '60',
      search: 'Amina',
    });
    const attendees = plainToInstance(ListEventAttendeesQueryDto, {
      page: '4',
      limit: '20',
    });

    expect(medical).toMatchObject({ page: 2, limit: 60, search: 'Amina' });
    expect(attendees).toMatchObject({ page: 4, limit: 20 });
    expect(validateSync(medical)).toHaveLength(0);
    expect(validateSync(attendees)).toHaveLength(0);
  });

  it('transforms communication, SMS, owner, and profile page limits', () => {
    const communication = plainToInstance(CommunicationPageQueryDto, {
      limit: '45',
      status: 'sent',
    });
    // CLAUDE.md / API_DESIGN_SPEC: list pages are capped at 100.
    const sms = plainToInstance(SmsMessagesQueryDto, {
      limit: '100',
      status: 'delivered',
      recipientType: 'guardian',
    });
    const owner = plainToInstance(OwnerDirectoryPageQueryDto, {
      limit: '80',
    });
    const profile = plainToInstance(ProfileRolePageQueryDto, {
      limit: '90',
      cursor: uuid,
    });

    expect(communication.limit).toBe(45);
    expect(sms.limit).toBe(100);
    expect(owner.limit).toBe(80);
    expect(profile.limit).toBe(90);
    for (const dto of [communication, sms, owner, profile]) {
      expect(validateSync(dto)).toHaveLength(0);
    }
    const oversizedSms = plainToInstance(SmsMessagesQueryDto, {
      limit: '500',
      status: 'delivered',
    });
    expect(oversizedSms.limit).toBe(500);
    expect(validateSync(oversizedSms).map((e) => e.property)).toEqual([
      'limit',
    ]);
  });

  it('materializes and validates each nested parent consent decision', () => {
    const dto = plainToInstance(ParentConsentBatchDto, {
      decisions: [
        { studentId: uuid, consentType: 'photo_release', granted: true },
      ],
    });

    expect(dto.decisions[0]).toBeInstanceOf(ParentConsentDecisionDto);
    expect(validateSync(dto)).toHaveLength(0);

    const invalid = plainToInstance(ParentConsentBatchDto, {
      decisions: [
        { studentId: 'not-a-uuid', consentType: 'x', granted: 'yes' },
      ],
    });
    expect(validateSync(invalid)).not.toHaveLength(0);
  });
});
