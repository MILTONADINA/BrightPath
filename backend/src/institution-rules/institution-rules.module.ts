import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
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
 */
@Module({
  imports: [PrismaModule],
  controllers: [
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
  ],
})
export class InstitutionRulesModule {}
