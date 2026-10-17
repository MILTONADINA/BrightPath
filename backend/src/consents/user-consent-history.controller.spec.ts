import { HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { SKIP_SUBSCRIPTION_KEY } from '../common/decorators/skip-subscription.decorator';
import { UserConsentPurpose } from './dto/user-consent-history.dto';
import { UserConsentHistoryController } from './user-consent-history.controller';
import { UserConsentHistoryService } from './user-consent-history.service';

describe('UserConsentHistoryController', () => {
  const history = {
    listOwn: jest.fn(),
    recordOwn: jest.fn(),
  };
  const controller = new UserConsentHistoryController(
    history as unknown as UserConsentHistoryService,
  );
  const request = {
    user: { sub: 'jwt-user', tenant_id: 'jwt-tenant' },
    ip: '203.0.113.9',
  };

  beforeEach(() => jest.clearAllMocks());

  it('uses only the authenticated identity for history reads', async () => {
    history.listOwn.mockResolvedValueOnce([]);
    await controller.listOwn(request);
    expect(history.listOwn).toHaveBeenCalledWith('jwt-user');
  });

  it('derives user, tenant and IP context from the authenticated request', async () => {
    history.recordOwn.mockResolvedValueOnce([{ id: 'row-1' }]);
    const dto = {
      consents: [
        {
          purpose: UserConsentPurpose.TERMS_OF_SERVICE,
          version: '2026-05-29',
          accepted: true,
        },
      ],
    };
    await controller.recordOwn(request, dto);
    expect(history.recordOwn).toHaveBeenCalledWith(
      'jwt-user',
      'jwt-tenant',
      '203.0.113.9',
      dto.consents,
    );
  });

  it('keeps the self-service route role-independent and POST explicit 201', () => {
    const reflector = new Reflector();
    expect(
      reflector.getAllAndOverride(SKIP_ROLES_KEY, [
        UserConsentHistoryController.prototype.recordOwn,
        UserConsentHistoryController,
      ]),
    ).toBe(true);
    expect(
      reflector.getAllAndOverride(SKIP_SUBSCRIPTION_KEY, [
        UserConsentHistoryController.prototype.recordOwn,
        UserConsentHistoryController,
      ]),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        HTTP_CODE_METADATA,
        UserConsentHistoryController.prototype.recordOwn,
      ),
    ).toBe(HttpStatus.CREATED);
  });
});
