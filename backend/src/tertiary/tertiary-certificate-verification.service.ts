import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  certificateVerifies,
  type CertificateResult,
  type IssuerStatus,
} from './tertiary-graduation-rules.helper';
import {
  TERTIARY_ISSUER_SIGNER,
  type TertiaryIssuerSigner,
} from './tertiary-ports';

export interface CertificateVerification {
  result: CertificateResult | 'not_found';
  issuer_ref: string | null;
  award_date: string | null;
  award_version: number | null;
}

const NONE = { issuer_ref: null, award_date: null, award_version: null };

/**
 * Public-minimum certificate verification (FR-012, FR-016). The lookup is
 * scoped by the tenant and school the certificate was issued under and by its
 * content address. Known and unknown hashes answer the same body shape; any
 * failure to assess degrades to "unavailable", never to "valid".
 */
@Injectable()
export class TertiaryCertificateVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TERTIARY_ISSUER_SIGNER)
    private readonly signer: TertiaryIssuerSigner,
  ) {}

  async verify(
    tenantId: string,
    organizationId: string,
    hash: string,
  ): Promise<CertificateVerification> {
    try {
      const scope = { tenant_id: tenantId, organization_id: organizationId };
      const certificate = /^[0-9a-f]{64}$/.test(hash)
        ? await this.prisma.tertiary_certificates.findFirst({
            where: { ...scope, content_sha256: hash },
            select: {
              id: true,
              award_id: true,
              award_version_no: true,
              content_json: true,
              content_sha256: true,
              signature: true,
              issuer_ref: true,
            },
          })
        : null;
      if (!certificate) return { result: 'not_found', ...NONE };
      const [events, award] = await Promise.all([
        this.prisma.tertiary_certificate_events.findMany({
          where: { ...scope, certificate_id: certificate.id },
          select: { event: true },
          take: 20,
        }),
        this.prisma.tertiary_awards.findFirst({
          where: { ...scope, id: certificate.award_id },
          select: { version_no: true, awarded_on: true },
        }),
      ]);
      const awardedOn = award?.awarded_on.toISOString().slice(0, 10) ?? '';
      const stated =
        (JSON.parse(certificate.content_json) as { awarded_on?: string })
          .awarded_on ?? '';
      const issuer = await this.assess(certificate);
      const result = certificateVerifies(
        {
          content_json: certificate.content_json,
          content_sha256: certificate.content_sha256,
          award_version_no: certificate.award_version_no,
          awarded_on: stated,
        },
        award ? { version_no: award.version_no, awarded_on: awardedOn } : null,
        {
          revoked: events.some((e) => e.event === 'REVOKED'),
          superseded: events.some((e) => e.event === 'SUPERSEDED'),
          issuer,
        },
      );
      return {
        result,
        issuer_ref: certificate.issuer_ref,
        award_date: stated || null,
        award_version: certificate.award_version_no,
      };
    } catch {
      return { result: 'unavailable', ...NONE };
    }
  }

  private async assess(certificate: {
    content_sha256: string;
    signature: string;
    issuer_ref: string;
  }): Promise<IssuerStatus> {
    try {
      return await this.signer.assess(
        certificate.content_sha256,
        certificate.signature,
        certificate.issuer_ref,
      );
    } catch {
      return 'unknown';
    }
  }
}
