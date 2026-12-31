import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  listStaffChoices,
  type SetupActor,
} from './academic-setup-reads.helper';
import type {
  AcademicStaffChoiceQueryDto,
} from './dto/academic-setup-reads.dto';

/** Feature 31 FR-001.b. */
@Injectable()
export class AcademicSetupReadsService {
  constructor(private readonly prisma: PrismaService) {}

  staffChoices(actor: SetupActor, query: AcademicStaffChoiceQueryDto) {
    return listStaffChoices(this.prisma, actor, query);
  }
}
