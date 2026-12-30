import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  PrivacyIncidentDecisionDto,
  PrivacyIncidentListQueryDto,
  PrivacyIncidentTransitionDto,
} from './security-operations-incidents.dto';

describe('privacy incident DTO numeric coercion', () => {
  it('coerces baseVersion on transitions and decisions', () => {
    expect(
      plainToInstance(PrivacyIncidentTransitionDto, {
        to: 'TRIAGE',
        baseVersion: '4',
      }).baseVersion,
    ).toBe(4);
    expect(
      plainToInstance(PrivacyIncidentDecisionDto, { baseVersion: '7' })
        .baseVersion,
    ).toBe(7);
  });

  it('coerces the list limit', () => {
    expect(
      plainToInstance(PrivacyIncidentListQueryDto, { limit: '50' }).limit,
    ).toBe(50);
  });
});
