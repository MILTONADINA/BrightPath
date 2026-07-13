import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * Optional program filter for GET /grades/programs/requirements. The filter is
 * best-effort: it is applied only when it resolves to a real program in the
 * caller's tenant, otherwise every tenant program's requirements are returned.
 */
export class ProgramRequirementsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by program', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  programId?: string;
}
