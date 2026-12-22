import { Module, type DynamicModule } from '@nestjs/common';
import {
  SelfSignupController,
  type SelfSignupRuntime,
} from './signup.controller';
import { SELF_SIGNUP_RUNTIME } from './signup.contract';
import { assertSignupPractice } from './signup-practice.helper';

/** Not imported by AppModule. Accidental default imports expose only refusals. */
@Module({
  controllers: [SelfSignupController],
  providers: [{ provide: SELF_SIGNUP_RUNTIME, useValue: null }],
})
export class SelfSignupModule {
  static forPractice(runtime: SelfSignupRuntime): DynamicModule {
    assertSignupPractice(runtime.environment());
    return {
      module: SelfSignupModule,
      providers: [{ provide: SELF_SIGNUP_RUNTIME, useValue: runtime }],
    };
  }
}
