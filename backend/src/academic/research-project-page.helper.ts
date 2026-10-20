import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IdKeysetQueryDto } from '../common/dto/id-keyset-query.dto';
import { findAcademicIdPage } from './academic-id-page.helper';
import { RESEARCH_PROJECT_RELATIONS } from './research-project-read-shape.helper';

/** Keyset page of research projects; `where` carries tenant + school scope. */
export function findResearchProjectPage(
  prisma: PrismaService,
  where: Prisma.research_projectsWhereInput,
  query?: IdKeysetQueryDto,
) {
  return findAcademicIdPage({
    where,
    query,
    find: (args) =>
      prisma.research_projects.findMany({
        ...args,
        include: RESEARCH_PROJECT_RELATIONS,
      }),
    count: (w) => prisma.research_projects.count({ where: w }),
  });
}
