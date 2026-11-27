import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  AlumniJobsListQueryDto,
  AlumniNewsletterComposeDto,
  AlumniNewsletterItemDto,
} from './alumni-jobs-community.dto';
import {
  AlumniEventOpsFeedbackAnswerDto,
  AlumniEventOpsFeedbackDto,
  AlumniEventOpsVersionParamDto,
} from './alumni-event-operations.dto';
import { AlumniMentorshipProposalQueryDto } from './alumni-mentorship.dto';
import { AlumniEventListQueryDto } from './alumni-event-model.dto';
import { AlumniContributionReadQueryDto } from './alumni-contribution-read.dto';
import { ContributionIndexQueryDto } from './alumni-contribution-index.dto';
import { AlumniContributionDonationStatsQueryDto } from './alumni-contribution-donation-stats.dto';
import {
  AlumniDonationPageQueryDto,
  AlumniEventPageQueryDto,
} from './alumni-collection-page-query.dto';

const errs = (cls: new () => object, raw: object) =>
  validateSync(plainToInstance(cls, raw) as object).map((e) => e.property);

describe('alumni query/param coercion', () => {
  it('coerces string query numbers to integers', () => {
    expect(
      plainToInstance(AlumniJobsListQueryDto, {
        limit: '10',
        graduation_year: '2020',
      }),
    ).toMatchObject({ limit: 10, graduation_year: 2020 });
    expect(
      plainToInstance(AlumniMentorshipProposalQueryDto, { limit: '7' }).limit,
    ).toBe(7);
    expect(plainToInstance(AlumniEventListQueryDto, { limit: '9' }).limit).toBe(
      9,
    );
    expect(
      plainToInstance(AlumniContributionReadQueryDto, { limit: '30' }).limit,
    ).toBe(30);
    expect(
      plainToInstance(ContributionIndexQueryDto, { limit: '40' }).limit,
    ).toBe(40);
    expect(
      plainToInstance(AlumniContributionDonationStatsQueryDto, { year: '2025' })
        .year,
    ).toBe(2025);
    expect(plainToInstance(AlumniEventOpsVersionParamDto, { v: '3' }).v).toBe(
      3,
    );
    expect(
      plainToInstance(AlumniDonationPageQueryDto, { limit: '5', year: '2024' }),
    ).toMatchObject({ limit: 5, year: 2024 });
  });

  it('rejects non-numeric limits instead of silently defaulting', () => {
    expect(errs(AlumniContributionReadQueryDto, { limit: 'abc' })).toContain(
      'limit',
    );
    expect(errs(ContributionIndexQueryDto, { limit: 'abc' })).toContain(
      'limit',
    );
    expect(errs(AlumniDonationPageQueryDto, { limit: '0' })).toContain('limit');
  });

  it('parses the upcoming flag strictly', () => {
    expect(
      plainToInstance(AlumniEventPageQueryDto, { upcoming: 'true' }).upcoming,
    ).toBe(true);
    expect(
      plainToInstance(AlumniEventPageQueryDto, { upcoming: 'yes' }).upcoming,
    ).toBe(false);
  });

  it('builds nested item/answer instances so nested validation runs', () => {
    const c = plainToInstance(AlumniNewsletterComposeDto, {
      items: [{ kind: 'EVENT', body: 'b' }],
    });
    expect(c.items[0]).toBeInstanceOf(AlumniNewsletterItemDto);
    const f = plainToInstance(AlumniEventOpsFeedbackDto, { answers: [{}] });
    expect(f.answers[0]).toBeInstanceOf(AlumniEventOpsFeedbackAnswerDto);
  });
});
