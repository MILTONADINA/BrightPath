import { UnauthorizedException } from '@nestjs/common';
import { Strategy, type VerifyFunctionWithRequest } from 'passport-http-bearer';
import { ExtractJwt } from 'passport-jwt';

/** Never let provider query/body input reach the trusted payload overload. */
export class HeaderOnlyBearerStrategy extends Strategy<VerifyFunctionWithRequest> {
  constructor(callback: VerifyFunctionWithRequest) {
    super({ passReqToCallback: true }, (request, token, done) => {
      if (
        typeof token !== 'string' ||
        ExtractJwt.fromAuthHeaderAsBearerToken()(request) !== token
      )
        return done(
          new UnauthorizedException('Bearer authorization header required'),
        );
      callback(request, token, done);
    });
  }
}
