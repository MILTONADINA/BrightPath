import { ApiProperty } from '@nestjs/swagger';
import { StorageTransferErrorCode } from '../storage-transfer.errors';

/**
 * Feature 26 FR-012 / FR-013 typed refusal body. Same shape as a
 * DomainException body so clients switch on `code`. `details` carries only
 * non-identifying context (for example JSON pointers of a refused field),
 * never an object path, URL or token.
 */
export class NativeSessionCustodyStorageTransferErrorDto {
  @ApiProperty({
    enum: StorageTransferErrorCode,
    enumName: 'NativeSessionCustodyStorageTransferErrorCode',
    example: StorageTransferErrorCode.LEGACY_UPLOAD_DISABLED,
  })
  code!: StorageTransferErrorCode;

  @ApiProperty({
    example:
      'Direct client-path uploads are disabled; request a server-issued upload reservation instead',
  })
  message!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    example: null,
  })
  details!: Record<string, unknown> | null;
}
