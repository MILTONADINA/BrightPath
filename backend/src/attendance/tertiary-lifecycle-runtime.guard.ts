import { CanActivate, Injectable } from '@nestjs/common';
import { releaseAuthorityUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import { releaseRuntimeEnvironment } from '../common/guards/release-evidence-admission.helper';

/**
 * The governed lifecycle routes are served only where the runtime names itself
 * development or test. Every other label, an unset one and any hosted
 * deployment included, answers the one registered release refusal before
 * validation or any read, until the release catalogue admits the route.
 */
@Injectable()
export class TertiaryLifecycleRuntimeGuard implements CanActivate {
  canActivate(): boolean {
    const label = releaseRuntimeEnvironment(process.env);
    if (label === 'node:development' || label === 'node:test') return true;
    throw releaseAuthorityUnavailable();
  }
}
