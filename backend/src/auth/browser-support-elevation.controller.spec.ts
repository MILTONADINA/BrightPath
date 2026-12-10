import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { hasValidatedBffPrincipal } from './bff-request-intake.guard';
import { bffSessionBindingOf } from './bff-session-authenticator';
import { BrowserSupportElevationController } from './browser-support-elevation.controller';
import { BrowserSupportElevationService } from './browser-support-elevation.service';
import type { StartImpersonationDto } from './dto/auth.dto';
import type { BrowserSupportElevationStopDto } from './dto/browser-support-elevation-response.dto';

jest.mock('./bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: jest.fn(),
}));

jest.mock('./bff-session-authenticator', () => ({
  bffSessionBindingOf: jest.fn(),
}));

const display = {
  elevated: true,
  reason: 'support',
  session: { id: 'elevation-1' },
};
const bound = { sessionId: 'web-session-1', generation: 3 };
const startBody: StartImpersonationDto = {
  targetUserId: 'target-1',
  reason: 'support',
  intent_id: 'intent-1',
};
const stopBody: BrowserSupportElevationStopDto = {
  elevationId: 'elevation-1',
  intent_id: 'intent-1',
};

function fixture() {
  const elevation = {
    start: jest.fn().mockResolvedValue(display),
    status: jest.fn().mockResolvedValue(display),
    stop: jest.fn().mockResolvedValue({ success: true }),
  };
  const module = Test.createTestingModule({
    controllers: [BrowserSupportElevationController],
    providers: [
      Reflector,
      // The declared guards resolve from these; neither decides a route outcome.
      { provide: PrismaService, useValue: {} },
      { provide: BrowserSupportElevationService, useValue: elevation },
    ],
  }).compile();
  return { elevation, module };
}

function browserRequest(): Request {
  const req: Request = Object.create(null);
  req.user = { sub: 'actor-1', userId: 'actor-1' };
  return req;
}

describe('BrowserSupportElevationController', () => {
  beforeEach(() => {
    jest.mocked(hasValidatedBffPrincipal).mockReset();
    jest.mocked(bffSessionBindingOf).mockReset();
    jest.mocked(hasValidatedBffPrincipal).mockReturnValue(true);
    jest.mocked(bffSessionBindingOf).mockReturnValue(bound);
  });

  it('start binds the session, generation and actor of this request with the body', async () => {
    const f = fixture();
    const module = await f.module;
    const req = browserRequest();
    await expect(
      module.get(BrowserSupportElevationController).start(req, startBody),
    ).resolves.toBe(display);
    expect(f.elevation.start).toHaveBeenCalledWith(
      'web-session-1',
      3,
      'actor-1',
      startBody,
    );
    expect(f.elevation.status).not.toHaveBeenCalled();
    expect(f.elevation.stop).not.toHaveBeenCalled();
    await module.close();
  });

  it('status reads the bound session only', async () => {
    const f = fixture();
    const module = await f.module;
    await expect(
      module.get(BrowserSupportElevationController).status(browserRequest()),
    ).resolves.toBe(display);
    expect(f.elevation.status).toHaveBeenCalledWith('web-session-1', 'actor-1');
    expect(f.elevation.start).not.toHaveBeenCalled();
    expect(f.elevation.stop).not.toHaveBeenCalled();
    await module.close();
  });

  it('stop ends the named elevation of the bound session', async () => {
    const f = fixture();
    const module = await f.module;
    const req = browserRequest();
    await expect(
      module.get(BrowserSupportElevationController).stop(req, stopBody),
    ).resolves.toEqual({ success: true });
    expect(f.elevation.stop).toHaveBeenCalledWith(
      'web-session-1',
      3,
      'actor-1',
      'elevation-1',
    );
    expect(f.elevation.start).not.toHaveBeenCalled();
    expect(f.elevation.status).not.toHaveBeenCalled();
    await module.close();
  });

  it("every route refuses a request whose principal is not this intake's", async () => {
    jest.mocked(hasValidatedBffPrincipal).mockReturnValue(false);
    const f = fixture();
    const module = await f.module;
    const controller = module.get(BrowserSupportElevationController);
    const req = browserRequest();
    // binding() refuses synchronously, before any service call.
    expect(() => controller.start(req, startBody)).toThrow(
      UnauthorizedException,
    );
    expect(() => controller.status(req)).toThrow(UnauthorizedException);
    expect(() => controller.stop(req, stopBody)).toThrow(UnauthorizedException);
    expect(f.elevation.start).not.toHaveBeenCalled();
    expect(f.elevation.status).not.toHaveBeenCalled();
    expect(f.elevation.stop).not.toHaveBeenCalled();
    expect(jest.mocked(bffSessionBindingOf)).not.toHaveBeenCalled();
    await module.close();
  });

  it('every route refuses a registered principal no longer on the request', async () => {
    const f = fixture();
    const module = await f.module;
    const controller = module.get(BrowserSupportElevationController);
    const req: Request = Object.create(null);
    expect(() => controller.start(req, startBody)).toThrow(
      UnauthorizedException,
    );
    expect(() => controller.status(req)).toThrow(UnauthorizedException);
    expect(() => controller.stop(req, stopBody)).toThrow(UnauthorizedException);
    expect(f.elevation.start).not.toHaveBeenCalled();
    expect(f.elevation.status).not.toHaveBeenCalled();
    expect(f.elevation.stop).not.toHaveBeenCalled();
    await module.close();
  });

  it('every route refuses a principal without a BFF session binding', async () => {
    jest.mocked(bffSessionBindingOf).mockReturnValue(null);
    const f = fixture();
    const module = await f.module;
    const controller = module.get(BrowserSupportElevationController);
    const req = browserRequest();
    expect(() => controller.start(req, startBody)).toThrow(
      UnauthorizedException,
    );
    expect(() => controller.status(req)).toThrow(UnauthorizedException);
    expect(() => controller.stop(req, stopBody)).toThrow(UnauthorizedException);
    expect(f.elevation.start).not.toHaveBeenCalled();
    expect(f.elevation.status).not.toHaveBeenCalled();
    expect(f.elevation.stop).not.toHaveBeenCalled();
    await module.close();
  });
});
