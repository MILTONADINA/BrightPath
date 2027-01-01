import { Module, Scope } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AcademicProgrammeChoicesController } from './academic-programme-choices.controller';
import { AcademicProgrammeController } from './academic-programme.controller';
import {
  ACADEMIC_PROGRAMME_APPROVERS,
  ACADEMIC_PROGRAMME_APPROVER_FAMILY,
  type AcademicProgrammeApprovers,
} from './academic-programme.ports';
import { AcademicProgrammeService } from './academic-programme.service';
import { InstitutionRulesAccreditorsController } from './institution-rules-accreditors.controller';
import { InstitutionRulesCapabilityGuard } from './institution-rules-capability.guard';
import { InstitutionRulesCertificationService } from './institution-rules-certification.service';
import { InstitutionRulesCurriculumService } from './institution-rules-curriculum.service';
import { InstitutionRulesProgrammesController } from './institution-rules-programmes.controller';
import { InstitutionRulesRegulatorService } from './institution-rules-regulator.service';
import { InstitutionRulesVocabularyService } from './institution-rules-vocabulary.service';
import { TvetCertificationDecisionController } from '../tvet/tvet-certification-decision.controller';
import { TvetCertificationDecisionService } from '../tvet/tvet-certification-decision.service';

/**
 * Feature 62 FR-006/007/008: versioned accreditor vocabularies, regulator
 * authority versions, certification rule versions and curriculum rule
 * versions. No INSTITUTION_RULES_CAPABILITY_GRANTS provider is bound
 * (OWNER-GRANT-001), so every route refuses until a grant source exists; the
 * global ReleaseAdmissionGuard also refuses in any release-restricted runtime.
 *
 * STRUCT-PROG-002: the programme approver port asks the school-named approver
 * grant for the family `institution.programme` (STRUCT-PROG words it
 * `academic_programme`). Any other family is refused.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [
    AcademicProgrammeChoicesController,
    AcademicProgrammeController,
    InstitutionRulesAccreditorsController,
    InstitutionRulesProgrammesController,
    TvetCertificationDecisionController,
  ],
  providers: [
    InstitutionRulesCapabilityGuard,
    InstitutionRulesVocabularyService,
    InstitutionRulesRegulatorService,
    InstitutionRulesCertificationService,
    InstitutionRulesCurriculumService,
    TvetCertificationDecisionService,
    AcademicProgrammeService,
    {
      provide: ACADEMIC_PROGRAMME_APPROVERS,
      scope: Scope.REQUEST,
      inject: [NamedApproverService],
      useFactory: (
        named: NamedApproverService,
      ): AcademicProgrammeApprovers => ({
        isNamedApprover: (schoolId, family, personId, tx) =>
          family === ACADEMIC_PROGRAMME_APPROVER_FAMILY
            ? named.isNamedApprover(
                schoolId,
                ACADEMIC_PROGRAMME_APPROVER_FAMILY,
                personId,
                tx,
              )
            : Promise.resolve(false),
      }),
    },
  ],
})
export class InstitutionRulesModule {}
