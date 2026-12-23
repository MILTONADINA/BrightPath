import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  listAcademicYears,
  listStaffChoices,
  type SetupActor,
} from './academic-setup-reads.helper';
import type {
  AcademicSetupListQueryDto,
  AcademicStaffChoiceQueryDto,
} from './dto/academic-setup-reads.dto';

/** Feature 31 FR-003.b and FR-001.b. */
@Injectable()
export class AcademicSetupReadsService {
  constructor(private readonly prisma: PrismaService) {}

  years(actor: SetupActor, query: AcademicSetupListQueryDto) {
    return listAcademicYears(this.prisma, actor, query);
  }

  staffChoices(actor: SetupActor, query: AcademicStaffChoiceQueryDto) {
    return listStaffChoices(this.prisma, actor, query);
  }
}
