import { Injectable } from '@nestjs/common';
import { SettingsAiService } from './settings-ai.service';
import { SettingsCommsService } from './settings-comms.service';
import type { SettingsAuditLogsQuery } from './audit-logs-read.helper';

@Injectable()
export class SettingsService {
  constructor(
    private readonly aiService: SettingsAiService,
    private readonly commsService: SettingsCommsService,
  ) {}

  // AI settings
  findAISettings(tenantId: string, featureKey?: string) {
    return this.aiService.findAISettings(tenantId, featureKey);
  }
  upsertAISettings(
    tenantId: string,
    featureKey: string,
    data: Parameters<SettingsAiService['upsertAISettings']>[2],
  ) {
    return this.aiService.upsertAISettings(tenantId, featureKey, data);
  }

  // Detailed AI settings (single per-tenant row, feature_key='detailed')
  findAISettingsDetailed(tenantId: string) {
    return this.aiService.findAISettingsDetailed(tenantId);
  }
  updateAISettingsDetailed(
    tenantId: string,
    updates: Parameters<SettingsAiService['updateAISettingsDetailed']>[1],
  ) {
    return this.aiService.updateAISettingsDetailed(tenantId, updates);
  }

  // Admission number settings
  findAdmissionNumberSettings(tenantId: string) {
    return this.aiService.findAdmissionNumberSettings(tenantId);
  }
  upsertAdmissionNumberSettings(
    tenantId: string,
    data: Parameters<SettingsAiService['upsertAdmissionNumberSettings']>[1],
  ) {
    return this.aiService.upsertAdmissionNumberSettings(tenantId, data);
  }
  getNextAdmissionNumber(tenantId: string) {
    return this.aiService.getNextAdmissionNumber(tenantId);
  }

  // Tenants / audit / academic
  findAllTenants() {
    return this.aiService.findAllTenants();
  }
  findSecurityAuditLogs(tenantId: string, limit?: number) {
    return this.aiService.findSecurityAuditLogs(tenantId, limit);
  }
  findAuditLogs(tenantId: string, query?: SettingsAuditLogsQuery) {
    return this.aiService.findAuditLogs(tenantId, query);
  }
  findAcademicYears(tenantId: string) {
    return this.aiService.findAcademicYears(tenantId);
  }

  // SMS settings
  findSmsSettings(tenantId: string) {
    return this.commsService.findSmsSettings(tenantId);
  }
  upsertSmsSettings(
    tenantId: string,
    data: Parameters<SettingsCommsService['upsertSmsSettings']>[1],
  ) {
    return this.commsService.upsertSmsSettings(tenantId, data);
  }

  // M-Pesa settings
  findMpesaSettings(tenantId: string) {
    return this.commsService.findMpesaSettings(tenantId);
  }
  upsertMpesaSettings(
    tenantId: string,
    data: Parameters<SettingsCommsService['upsertMpesaSettings']>[1],
  ) {
    return this.commsService.upsertMpesaSettings(tenantId, data);
  }

  // WhatsApp settings
  findWhatsappSettings(tenantId: string) {
    return this.commsService.findWhatsappSettings(tenantId);
  }
  upsertWhatsappSettings(
    tenantId: string,
    data: Parameters<SettingsCommsService['upsertWhatsappSettings']>[1],
  ) {
    return this.commsService.upsertWhatsappSettings(tenantId, data);
  }

  // Country presets
  findAllCountries() {
    return this.commsService.findAllCountries();
  }
}
