import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import {
  AssessmentDefinitionVersionPageDto,
  AssessmentDefinitionListPageDto,
  AssessmentPolicyVersionPageDto,
} from './dto/academic-assessment-page-response.dto';

/**
 * Typed 200 responses of the assessment policy and definition list reads
 * (INV-CONTRACT-023), kept here so both controllers stay under their 150-line
 * cap. Descriptions are unchanged.
 */
export function ApiAssessmentPolicyPageOk() {
  return applyDecorators(
    ApiOkResponse({
      type: AssessmentPolicyVersionPageDto,
      description: 'Keyset page of AssessmentPolicyVersionDto',
    }),
  );
}

export function ApiAssessmentDefinitionListOk() {
  return applyDecorators(
    ApiOkResponse({
      type: AssessmentDefinitionListPageDto,
      description:
        'Keyset page of AssessmentDefinitionVersionDto (latest version each)',
    }),
  );
}

export function ApiAssessmentDefinitionVersionsOk() {
  return applyDecorators(
    ApiOkResponse({
      type: AssessmentDefinitionVersionPageDto,
      description:
        'Keyset page of AssessmentDefinitionVersionDto, oldest first',
    }),
  );
}
