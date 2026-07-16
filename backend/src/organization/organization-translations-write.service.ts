import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { setTenantSettingsKey } from './tenant-settings-merge.helper';
import { CreateTranslationDto } from './dto/create-translation.dto';
import { UpdateTranslationDto } from './dto/update-translation.dto';

export interface TranslationRecord {
  id: string;
  tenant_id: string;
  key: string;
  language: string;
  value: string;
  created_at: string;
  updated_at: string;
}

/**
 * i18n translation-override writes. No dedicated translations table is
 * provisioned, so overrides are persisted inside the caller tenant's
 * `tenants.settings.translations` JSON array (the same envelope pattern used for
 * `settings.config`). Tenant is always resolved server-side from the JWT — a
 * caller can only ever mutate their own tenant's overrides.
 */
@Injectable()
export class OrganizationTranslationsWriteService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(
    userId: string,
    jwtTenantId?: string,
  ): Promise<string> {
    if (jwtTenantId) return jwtTenantId;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return profile.tenant_id;
  }

  private async load(
    tenantId: string,
  ): Promise<{ settings: Record<string, unknown>; list: TranslationRecord[] }> {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    const settings = (tenant?.settings as Record<string, unknown> | null) ?? {};
    const list = Array.isArray(settings.translations)
      ? (settings.translations as TranslationRecord[])
      : [];
    return { settings, list };
  }

  private async persist(
    tenantId: string,
    _settings: Record<string, unknown>,
    list: TranslationRecord[],
  ): Promise<void> {
    // Atomic single-statement merge of ONLY settings.translations (jsonb_set),
    // so a concurrent write to another settings sub-key is not clobbered by a
    // stale whole-column read-modify-write. (The list itself is still computed
    // from a prior read in load(); a narrower intra-list append race is out of
    // scope here — this closes the cross-sub-key lost-update.)
    await setTenantSettingsKey(this.prisma, tenantId, 'translations', list);
  }

  /** Append a new translation override to the caller tenant. */
  async create(
    userId: string,
    dto: CreateTranslationDto,
    jwtTenantId?: string,
  ): Promise<TranslationRecord> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    const { settings, list } = await this.load(tenantId);
    const now = new Date().toISOString();
    const record: TranslationRecord = {
      id: randomUUID(),
      tenant_id: tenantId,
      key: dto.key,
      language: dto.language,
      value: dto.value,
      created_at: now,
      updated_at: now,
    };
    list.push(record);
    await this.persist(tenantId, settings, list);
    return record;
  }

  /** Merge changes into an existing override owned by the caller tenant. */
  async update(
    userId: string,
    id: string,
    dto: UpdateTranslationDto,
    jwtTenantId?: string,
  ): Promise<TranslationRecord> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    const { settings, list } = await this.load(tenantId);
    const existing = list.find((t) => t.id === id);
    if (!existing) {
      throw new NotFoundException('Translation not found');
    }
    if (dto.key !== undefined) existing.key = dto.key;
    if (dto.language !== undefined) existing.language = dto.language;
    if (dto.value !== undefined) existing.value = dto.value;
    existing.updated_at = new Date().toISOString();
    await this.persist(tenantId, settings, list);
    return existing;
  }
}
