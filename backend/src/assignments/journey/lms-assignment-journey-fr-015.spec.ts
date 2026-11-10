import {
  LMS_JOURNEY_ENABLED_PROFILES,
  LMS_JOURNEY_NO_STORE_HEADERS,
  LMS_JOURNEY_OPERATION,
  LMS_JOURNEY_TRANSPORT,
  isJourneyOperationEnabled,
} from './lms-assignment-journey.operations';
import {
  LMS_JOURNEY_CAPABILITY,
  LMS_JOURNEY_ROLE_GRANTS,
  journeyCapabilitiesForRoles,
} from '../../common/capabilities/lms-assignment-journey.capabilities';

describe('FR-015 journey is online-only and disabled by default', () => {
  it('declares no queued write, offline draft or cached private file URL', () => {
    expect(LMS_JOURNEY_TRANSPORT.onlineOnly).toBe(true);
    expect(LMS_JOURNEY_TRANSPORT.queueableWrites).toBe(false);
    expect(LMS_JOURNEY_TRANSPORT.offlineDraft).toBe(false);
    expect(LMS_JOURNEY_TRANSPORT.cachePrivateFileUrls).toBe(false);
    expect(LMS_JOURNEY_NO_STORE_HEADERS['Cache-Control']).toBe('no-store');
  });

  it('is not admitted by FIRST_SCHOOL_PORTAL_V1 or any unknown profile', () => {
    expect(LMS_JOURNEY_ENABLED_PROFILES).toEqual([]);
    for (const op of Object.values(LMS_JOURNEY_OPERATION)) {
      expect(isJourneyOperationEnabled('FIRST_SCHOOL_PORTAL_V1', op)).toBe(false);
      expect(isJourneyOperationEnabled(undefined, op)).toBe(false);
      expect(isJourneyOperationEnabled('anything', op)).toBe(false);
    }
  });

  it('grants no capability to any role until OWNER-GRANT-001 is decided', () => {
    for (const cap of Object.values(LMS_JOURNEY_CAPABILITY)) {
      expect(LMS_JOURNEY_ROLE_GRANTS[cap]).toEqual([]);
    }
    const held = journeyCapabilitiesForRoles(['admin', 'teacher', 'principal']);
    expect(held.size).toBe(0);
  });

  it('derives a capability only from an explicit grant', () => {
    const held = journeyCapabilitiesForRoles(['teacher'], {
      ...LMS_JOURNEY_ROLE_GRANTS,
      [LMS_JOURNEY_CAPABILITY.PUBLISH]: ['teacher'],
    });
    expect([...held]).toEqual([LMS_JOURNEY_CAPABILITY.PUBLISH]);
  });
});
