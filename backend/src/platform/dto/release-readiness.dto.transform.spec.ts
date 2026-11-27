import { plainToInstance } from 'class-transformer';
import {
  SurfaceContractsReleaseCompatibilityDto,
  SurfaceContractsReleaseErrorDto,
  SurfaceContractsReleaseFindingDto,
  SurfaceContractsReleaseHealthIdentityDto,
  SurfaceContractsReleaseManifestSummaryDto,
  SurfaceContractsReleaseMemberDto,
  SurfaceContractsReleaseProvenanceDto,
  SurfaceContractsReleaseReadinessResponseDto,
  SurfaceContractsSystemHealthResponseDto,
} from './release-readiness.dto';

describe('release readiness DTO nested typing', () => {
  it('a member carries typed provenance and compatibility', () => {
    const m = plainToInstance(SurfaceContractsReleaseMemberDto, {
      provenance: {},
      compatibility: {},
    });
    expect(m.provenance).toBeInstanceOf(SurfaceContractsReleaseProvenanceDto);
    expect(m.compatibility).toBeInstanceOf(
      SurfaceContractsReleaseCompatibilityDto,
    );
  });

  it('an error carries typed findings', () => {
    const e = plainToInstance(SurfaceContractsReleaseErrorDto, {
      findings: [{}, {}],
    });
    expect(e.findings).toHaveLength(2);
    for (const f of e.findings)
      expect(f).toBeInstanceOf(SurfaceContractsReleaseFindingDto);
  });

  it('the readiness response types its manifest, members and error', () => {
    const r = plainToInstance(SurfaceContractsReleaseReadinessResponseDto, {
      manifest: {},
      members: [{}],
      error: { findings: [] },
    });
    expect(r.manifest).toBeInstanceOf(
      SurfaceContractsReleaseManifestSummaryDto,
    );
    expect(r.members[0]).toBeInstanceOf(SurfaceContractsReleaseMemberDto);
    expect(r.error).toBeInstanceOf(SurfaceContractsReleaseErrorDto);
  });

  it('the system health response types its release identity', () => {
    const h = plainToInstance(SurfaceContractsSystemHealthResponseDto, {
      release: {},
    });
    expect(h.release).toBeInstanceOf(SurfaceContractsReleaseHealthIdentityDto);
  });
});
