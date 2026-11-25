import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { createReleaseArtifactModule } from './release-artifact.builder';
import {
  OPENAPI_DEFAULT_PRODUCTION_SERVER,
  OPENAPI_LOCAL_SERVER,
  productionServerUrl,
} from './release-artifact-openapi';

@Controller('artifact-probe')
class ArtifactProbeController {
  @Get('ping')
  ping(): string {
    return 'ok';
  }
}

@Module({ controllers: [ArtifactProbeController] })
class ArtifactProbeModule {}

async function buildProbeArtifact() {
  return createReleaseArtifactModule(async () => ({
    AppModule: ArtifactProbeModule,
  }));
}

describe('RELEASE-AUTH-AC-001 LB-06-F15 release artifact assembly', () => {
  it('exports the compiled controllers, no invented registration and the published document', async () => {
    const artifact = await buildProbeArtifact();
    expect(artifact.artifact_member).toBe('backend');
    expect(artifact.controllers).toEqual([ArtifactProbeController]);
    expect(artifact.registrations).toEqual([]);
    expect(Object.keys(artifact.openapi.paths)).toEqual([
      '/api/v1/artifact-probe/ping',
    ]);
    expect(artifact.openapi.info.title).toBe('BrightPath API');
    expect(artifact.openapi.servers).toEqual([
      { url: OPENAPI_LOCAL_SERVER, description: 'Local development' },
      {
        url: productionServerUrl(process.env),
        description: 'Production',
      },
    ]);
    expect(
      Object.keys(artifact.openapi.components?.securitySchemes ?? {}),
    ).toEqual(['supabase-jwt', 'bff-session']);
  });

  it('publishes the configured production server without a trailing slash', () => {
    expect(productionServerUrl({})).toBe(OPENAPI_DEFAULT_PRODUCTION_SERVER);
    expect(
      productionServerUrl({ API_PUBLIC_URL: 'https://api.example.org/' }),
    ).toBe('https://api.example.org');
  });
});
