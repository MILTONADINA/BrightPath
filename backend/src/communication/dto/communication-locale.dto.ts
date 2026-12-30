import {
  IsIn,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CRITICAL_RECOVERY_TEMPLATE_KEYS } from '../communication-locale.helper';

const LANGUAGE_CODE_PATTERN = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;

/** Body for POST /communication/locales/templates: a reviewed template text. */
export class CreateLocaleTemplateDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Idempotency intent id (FR-026)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: 'ar', description: 'BCP-47 language tag' })
  @IsString()
  @Matches(LANGUAGE_CODE_PATTERN)
  language_code!: string;

  @ApiProperty({ enum: CRITICAL_RECOVERY_TEMPLATE_KEYS })
  @IsIn(CRITICAL_RECOVERY_TEMPLATE_KEYS)
  template_key!: (typeof CRITICAL_RECOVERY_TEMPLATE_KEYS)[number];

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body_text!: string;
}

/** Body for POST /communication/locales/activations (idempotent by intent_id). */
export class ActivateLanguageDto {
  @ApiProperty({ format: 'uuid', description: 'Idempotency intent id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: 'ar' })
  @IsString()
  @Matches(LANGUAGE_CODE_PATTERN)
  language_code!: string;
}

export class LocaleTemplateResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  language_code!: string;

  @ApiProperty({ enum: CRITICAL_RECOVERY_TEMPLATE_KEYS })
  template_key!: string;

  @ApiProperty({ enum: ['ltr', 'rtl'] })
  direction!: 'ltr' | 'rtl';
}

export class LanguageActivationResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  language_code!: string;

  @ApiProperty({ enum: ['ltr', 'rtl'] })
  direction!: 'ltr' | 'rtl';

  @ApiProperty({
    description: 'True when the intent had already been recorded',
  })
  replayed!: boolean;
}

export class RenderedTemplateDto {
  @ApiProperty({ enum: ['reviewed', 'fallback'] })
  status!: 'reviewed' | 'fallback';

  @ApiProperty()
  language_code!: string;

  @ApiProperty({ enum: ['ltr', 'rtl'] })
  direction!: 'ltr' | 'rtl';

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Null when no reviewed text exists',
  })
  body!: string | null;

  @ApiProperty({ nullable: true })
  fallback!: { code: string; message: string } | null;
}

/** Path parameters for GET /communication/locales/:languageCode/templates/:templateKey. */
export class RenderLocaleTemplateParamsDto {
  @ApiProperty({ example: 'ar' })
  @IsString()
  @Matches(LANGUAGE_CODE_PATTERN)
  languageCode!: string;

  @ApiProperty({ enum: CRITICAL_RECOVERY_TEMPLATE_KEYS })
  @IsIn(CRITICAL_RECOVERY_TEMPLATE_KEYS)
  templateKey!: (typeof CRITICAL_RECOVERY_TEMPLATE_KEYS)[number];
}
