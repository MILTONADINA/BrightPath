import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { API_DTO_ERRORS_COLLECTION_MAX } from './api-dto-errors.constants';
import { IsDateOnOrAfter } from '../is-date-on-or-after.decorator';
import {
  AmountWithCurrency,
  MutuallyExclusiveWith,
} from './cross-field.decorators';

/**
 * Spec-only fixture (feature 53 US-53.1): a representative write operation
 * with a nested collection, cross-field rules and a spy service so tests can
 * assert that a rejected request reached NO service, repository, audit or
 * provider call.
 */
export class ApiDtoErrorsFixtureItemDto {
  @IsString()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  quantity?: number;
}

export class ApiDtoErrorsFixtureCreateDto {
  @IsString()
  @MaxLength(100)
  title!: string;

  @IsArray()
  @ArrayMaxSize(API_DTO_ERRORS_COLLECTION_MAX)
  @ValidateNested({ each: true })
  @Type(() => ApiDtoErrorsFixtureItemDto)
  items!: ApiDtoErrorsFixtureItemDto[];

  @IsOptional()
  @IsString()
  @MaxLength(10)
  starts_on?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  @IsDateOnOrAfter('starts_on')
  ends_on?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @AmountWithCurrency('currency')
  amount?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3)
  @AmountWithCurrency('amount')
  currency?: string;
}

export class ApiDtoErrorsFixtureListQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  after?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  @Type(() => Number)
  @MutuallyExclusiveWith(['after'])
  page?: number;
}

export class ApiDtoErrorsFixtureResponseItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
}

export class ApiDtoErrorsFixtureResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: () => [ApiDtoErrorsFixtureResponseItemDto] })
  items!: ApiDtoErrorsFixtureResponseItemDto[];
}

export interface ApiDtoErrorsFixtureSpies {
  create: jest.Mock;
  list: jest.Mock;
  read: jest.Mock;
}

/** Mutation fixture: the same DTO with its collection bound removed. */
export class ApiDtoErrorsFixtureUnboundedDto {
  @IsString()
  @MaxLength(100)
  title!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApiDtoErrorsFixtureItemDto)
  items!: ApiDtoErrorsFixtureItemDto[];
}
