import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class TransportRouteListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  vehicleRegistration?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }): unknown => {
    const input: unknown = value;
    return input === 'true' ? true : input === 'false' ? false : input;
  })
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({ description: 'Restrict results to one school' })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
