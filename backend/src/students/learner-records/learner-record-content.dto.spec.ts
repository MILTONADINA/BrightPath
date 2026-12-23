import { randomUUID } from 'node:crypto';
import { Controller, Get } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import {
  ProjectedResponse,
  projectResponse,
} from '../../common/validation/response-projection';
import { LearnerRecordListDto } from './dto/learner-record-response.dto';
import { memoryPrisma } from './learner-record-memory.spec-helper';
import { learnerRecordKit, newWorld } from './learner-record-world.spec-helper';

@Controller('probe')
class ProbeController {
  @Get()
  @ProjectedResponse(LearnerRecordListDto)
  list(): null {
    return null;
  }
}

/** One stored content row per family, as versionContent returns it. */
const CONTENT = {
  achievement: {
    achievement_type: 'sport',
    title: 'T',
    description: null,
    achievement_date: '2026-12-01',
    academic_year_id: null,
    term_id: null,
    award_name: null,
    competition_level: null,
    finishing_position: '1',
  },
  certificate: {
    certificate_type: 'leaving',
    title: 'T',
    description: null,
    valid_until: '2027-12-01',
    certificate_number: 'N-1',
  },
  membership: {
    team_id: '50000000-0000-4000-8000-000000000001',
    position: null,
    jersey_number: 7,
    joined_date: '2026-12-01',
  },
};

describe('learner record list content contract (feature 03 FR-017)', () => {
  it('publishes the three calendar days as typed content', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProbeController],
    }).compile();
    const app = moduleRef.createNestApplication();
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    const schemas = document.components?.schemas ?? {};
    for (const day of ['achievement_date', 'valid_until', 'joined_date']) {
      expect(schemas.LearnerRecordContentDto).toMatchObject({
        properties: { [day]: { format: 'date' } },
      });
    }
    // A plain $ref: what the wire-contract inventory follows into the child.
    expect(schemas.LearnerRecordListItemDto).toMatchObject({
      properties: {
        content: { $ref: '#/components/schemas/LearnerRecordContentDto' },
      },
    });
    await app.close();
  });

  it('lists a membership version with the content of its own table', async () => {
    const world = newWorld();
    const { prisma } = memoryPrisma(world);
    const kit = learnerRecordKit(prisma, world, 'sports-team-membership');
    const team = await prisma.sports_teams.create({
      data: { tenant_id: world.tenant, name: 'First XI', sport: 'football' },
    });
    await kit.records.draft(
      world.tenant,
      kit.drafter,
      'sports-team-membership',
      {
        intent_id: randomUUID(),
        student_id: world.learner,
        membership: { team_id: team.id, joined_date: '2026-01-10' },
      },
    );
    const listed = await kit.lists.list(
      world.tenant,
      kit.drafter,
      'sports-team-membership',
      {},
    );
    expect(listed.data.map((row) => row.content)).toEqual([
      { team_id: team.id, joined_date: '2026-01-10' },
    ]);
  });

  it.each(Object.entries(CONTENT))(
    'returns every %s field and drops an undeclared one',
    (_family, content) => {
      const projected = projectResponse(LearnerRecordListDto, {
        data: [{ content: { ...content, tenant_id: 'x' } }, {}],
      });
      expect(projected).toStrictEqual({ data: [{ content }, {}] });
    },
  );
});
