import 'reflect-metadata';
import { DECORATORS } from '@nestjs/swagger';
import { AcceptInvitationResponseDto } from './accept-invitation-response.dto';
import { CreateInvitationResponseDto } from './create-invitation-response.dto';
import {
  InvitationLookupErrorResponseDto,
  InvitationPreviewResponseDto,
} from './invitation-preview-response.dto';

const props = (cls: new () => object, key: string) =>
  Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES,
    cls.prototype,
    key,
  ) as Record<string, unknown>;

describe('invitation response DTO contracts', () => {
  it('create response documents delivery fields and never a token field', () => {
    const c = CreateInvitationResponseDto;
    expect(props(c, 'success')).toMatchObject({ example: true });
    expect(props(c, 'invitation_id')).toBeDefined();
    expect(props(c, 'recipient_email')).toBeDefined();
    expect(props(c, 'expires_at')).toMatchObject({
      type: String,
      format: 'date-time',
    });
    expect(props(c, 'notification_sent')).toBeDefined();
    expect(props(c, 'notification_error')).toMatchObject({ nullable: true });
    expect(
      Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES_ARRAY, c.prototype),
    ).not.toContain(':token');
    expect(new c()).toBeInstanceOf(CreateInvitationResponseDto);
  });

  it('preview response exposes only lookup fields with the right nullability', () => {
    const c = InvitationPreviewResponseDto;
    expect(
      Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES_ARRAY, c.prototype),
    ).toEqual([
      ':username',
      ':display_name',
      ':email',
      ':role',
      ':status',
      ':expires_at',
    ]);
    expect(props(c, 'email')).toMatchObject({ nullable: true });
    expect(props(c, 'status')).toMatchObject({ example: 'pending' });
    expect(props(c, 'expires_at')).toMatchObject({ format: 'date-time' });
    expect(props(InvitationLookupErrorResponseDto, 'error')).toBeDefined();
  });

  it('accept response marks the failure reason optional', () => {
    const c = AcceptInvitationResponseDto;
    expect(props(c, 'success').required).not.toBe(false);
    expect(props(c, 'error').required).toBe(false);
    expect(props(c, 'error')).toMatchObject({
      description: 'Reason the invitation could not be accepted',
    });
  });
});
