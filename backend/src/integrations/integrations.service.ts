import { Injectable } from '@nestjs/common';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsTestService } from './integrations-test.service';

@Injectable()
export class IntegrationsService {
  constructor(
    private readonly credentialsService: IntegrationsCredentialsService,
    private readonly testService: IntegrationsTestService,
  ) {}

  saveCredentials(
    tenantId: string,
    type: string,
    provider: string,
    credentials: Record<string, unknown>,
  ) {
    return this.credentialsService.saveCredentials(
      tenantId,
      type,
      provider,
      credentials,
    );
  }

  getCredentials(tenantId: string, type: string, provider: string) {
    return this.credentialsService.getCredentials(tenantId, type, provider);
  }

  testConnection(
    tenantId: string,
    type: string,
    provider: string,
    credentials?: Record<string, unknown>,
  ) {
    return this.testService.testConnection(
      tenantId,
      type,
      provider,
      credentials,
    );
  }
}
