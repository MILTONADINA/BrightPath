/** Feature 48 AO-5 and AO-6: which staff routes declare a school-grant door. */
import { SCHOOL_GRANT_DOOR_KEY } from '../auth/role-grants/school-grant-door.helper';
import { SCHOOL_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
import { AlumniEventCheckInController } from './alumni-event-checkin.controller';
import { AlumniEventMediaController } from './alumni-event-media.controller';
import { AlumniEventModelController } from './alumni-event-model.controller';
import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import { AlumniEventPublicationController } from './alumni-event-publication.controller';
import { AlumniEventThanksController } from './alumni-event-thanks.controller';
import { AlumniOnboardingEventsContributionController } from './alumni-onboarding-events-contribution.controller';
import { AlumniServiceContributionsController } from './alumni-service-contributions.controller';

const door = (controller: { prototype: object }, handler: string): unknown =>
  Reflect.getMetadata(
    SCHOOL_GRANT_DOOR_KEY,
    (controller.prototype as Record<string, object>)[handler],
  );

it.each([
  [AlumniEventCheckInController, 'correct', 'alumni.event.operate'],
  [AlumniEventThanksController, 'compose', 'alumni.event.thanks.author'],
  [AlumniEventThanksController, 'dispatch', 'alumni.event.thanks.dispatch'],
  [
    AlumniServiceContributionsController,
    'schedule',
    'alumni.contribution.schedule',
  ],
  [AlumniEventOperationsController, 'checkIn', 'alumni.event.operate'],
  [AlumniEventOperationsController, 'decide', 'alumni.event.attendance'],
])(
  '%p.%s declares %s, a capability no second factor gates',
  (c, h, capability) => {
    expect(door(c, h)).toBe(capability);
    expect(SCHOOL_CAPABILITIES[capability].mfa).toBe('NONE');
  },
);

it.each([
  [AlumniEventPublicationController, 'dispatch', 'alumni.event.publish'],
  [AlumniOnboardingEventsContributionController, 'issue', 'alumni.invite'],
  [AlumniEventModelController, 'publish', 'alumni.event.publish'],
])('%p.%s declares %s, whose door asks a second factor', (c, h, capability) => {
  expect(door(c, h)).toBe(capability);
  expect(SCHOOL_CAPABILITIES[capability].mfa).toBe('REQUIRED');
});

it.each([
  [AlumniServiceContributionsController, 'accept'],
  [AlumniServiceContributionsController, 'complete'],
  [AlumniEventMediaController, 'draft'],
  [AlumniEventMediaController, 'publish'],
])('%p.%s declares no door', (c, h) => {
  expect(door(c, h)).toBeUndefined();
});
