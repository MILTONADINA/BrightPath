import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { Controller, Get, Post, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FinanceCollectionOperationContractGuard,
  handlerRoute,
} from './finance-collection-operation-contract.guard';

@Controller(['finance/array-path', 'second'])
class ArrayPathController {
  @Get(['listing', 'alias'])
  list() {
    return 1;
  }
  @Post()
  unmappedMutation() {
    return 1;
  }
  plain() {
    return 1;
  }
}

@Controller()
class NoPathController {
  @Get()
  read() {
    return 1;
  }
}

const ctxFor = (controller: Function, handler: Function) =>
  ({
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
  }) as never;

describe('handlerRoute', () => {
  it('uses the first path of array-declared controller and handler paths', () => {
    expect(
      handlerRoute(ArrayPathController, ArrayPathController.prototype.list),
    ).toEqual({
      method: 'GET',
      path: expect.stringContaining('finance/array-path'),
    });
    expect(
      handlerRoute(ArrayPathController, ArrayPathController.prototype.list)
        ?.path,
    ).toContain('listing');
    expect(
      handlerRoute(ArrayPathController, ArrayPathController.prototype.list)
        ?.path,
    ).not.toContain('alias');
  });

  it('is null for a handler with no route method metadata or a non-numeric/unknown method', () => {
    expect(
      handlerRoute(ArrayPathController, ArrayPathController.prototype.plain),
    ).toBeNull();
    const handler = function bogus() {
      return 1;
    };
    Reflect.defineMetadata(METHOD_METADATA, 9999, handler);
    expect(handlerRoute(NoPathController, handler)).toBeNull();
    Reflect.defineMetadata(METHOD_METADATA, 'GET', handler);
    expect(handlerRoute(NoPathController, handler)).toBeNull();
  });

  it('an empty controller path still yields the handler method', () => {
    expect(
      handlerRoute(NoPathController, NoPathController.prototype.read),
    ).toMatchObject({ method: RequestMethod[RequestMethod.GET] });
  });
});

describe('FinanceCollectionOperationContractGuard deny by default', () => {
  const guard = new FinanceCollectionOperationContractGuard(new Reflector());

  it('O-53-4 / DC-5 refuses an unrouted handler with 404 RELEASE.OPERATION.DISABLED', () => {
    let thrown: unknown;
    try {
      guard.canActivate(
        ctxFor(ArrayPathController, ArrayPathController.prototype.plain),
      );
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).getStatus()).toBe(404);
    expect((thrown as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
  });

  it('O-53-4 / DC-5 refuses a mutation that is not declared in the operation catalogue, before any domain read', () => {
    try {
      guard.canActivate(
        ctxFor(
          ArrayPathController,
          ArrayPathController.prototype.unmappedMutation,
        ),
      );
      throw new Error('expected refusal');
    } catch (e) {
      const error = e as DomainException;
      expect(error.getStatus()).toBe(404);
      expect(error.getResponse()).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
    }
  });

  it('lets reads through without consulting the catalogue', () => {
    expect(
      guard.canActivate(
        ctxFor(ArrayPathController, ArrayPathController.prototype.list),
      ),
    ).toBe(true);
  });
});
