import { Injectable } from '@nestjs/common';
import { FinancialFeesService } from './financial-fees.service';
import { FinancialPaymentsService } from './financial-payments.service';
import { FinancialMpesaService } from './financial-mpesa.service';
import { FinancialMpesaStatusService } from './financial-mpesa-status.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { RecordPaymentDto } from './record-payment.dto';
import type { InitiateMpesaPaymentDto } from './initiate-mpesa-payment.dto';
import type { FinancialMpesaAdmission } from './financial-mpesa-dispatch-admission.helper';

@Injectable()
export class FinancialService {
  constructor(
    private readonly feesSvc: FinancialFeesService,
    private readonly paymentsSvc: FinancialPaymentsService,
    private readonly mpesaSvc: FinancialMpesaService,
    private readonly mpesaStatusSvc: FinancialMpesaStatusService,
  ) {}

  // ============================================================================
  // FEE STRUCTURES
  // ============================================================================

  createFeeStructure(
    tenantId: string,
    data: Record<string, unknown>,
    scope?: ActorOrganizationScope,
  ) {
    return this.feesSvc.createFeeStructure(tenantId, data, scope);
  }

  findAllFeeStructures(tenantId: string, scope?: ActorOrganizationScope) {
    return this.feesSvc.findAllFeeStructures(tenantId, scope);
  }

  updateFeeStructure(
    tenantId: string,
    id: string,
    data: Record<string, unknown>,
    scope?: ActorOrganizationScope,
  ) {
    return this.feesSvc.updateFeeStructure(tenantId, id, data, scope);
  }

  deleteFeeStructure(
    tenantId: string,
    id: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.feesSvc.deleteFeeStructure(tenantId, id, scope);
  }

  // ============================================================================
  // INVOICES
  // ============================================================================

  createInvoice(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
    scope?: ActorOrganizationScope,
  ) {
    return this.feesSvc.createInvoice(tenantId, userId, data, scope);
  }

  findAllInvoices(
    tenantId: string,
    query: Record<string, unknown>,
    parentScopeUserId?: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.feesSvc.findAllInvoices(
      tenantId,
      query,
      parentScopeUserId,
      scope,
    );
  }

  findOneInvoice(
    tenantId: string,
    id: string,
    parentScopeUserId?: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.feesSvc.findOneInvoice(tenantId, id, parentScopeUserId, scope);
  }

  updateInvoice(
    tenantId: string,
    id: string,
    data: Record<string, unknown>,
    scope?: ActorOrganizationScope,
  ) {
    return this.feesSvc.updateInvoice(tenantId, id, data, scope);
  }

  // ============================================================================
  // PAYMENTS
  // ============================================================================

  recordPayment(
    tenantId: string,
    userId: string,
    data: RecordPaymentDto,
    scope?: ActorOrganizationScope,
  ) {
    return this.paymentsSvc.recordPayment(tenantId, userId, data, scope);
  }

  findAllPayments(
    tenantId: string,
    query: Record<string, unknown>,
    scope?: ActorOrganizationScope,
  ) {
    return this.paymentsSvc.findAllPayments(tenantId, query, scope);
  }

  getReceipt(
    tenantId: string,
    id: string,
    parentScopeUserId?: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.paymentsSvc.getReceipt(tenantId, id, parentScopeUserId, scope);
  }

  // ============================================================================
  // STATS
  // ============================================================================

  getFeeStats(tenantId: string, scope?: ActorOrganizationScope) {
    return this.paymentsSvc.getFeeStats(tenantId, scope);
  }

  // ============================================================================
  // M-PESA
  // ============================================================================

  initiateMpesaPayment(
    tenantId: string,
    userId: string,
    data: InitiateMpesaPaymentDto,
    userRoles: string[] = [],
    admission?: FinancialMpesaAdmission,
  ) {
    return this.mpesaSvc.initiateMpesaPayment(
      tenantId,
      userId,
      data,
      userRoles,
      admission,
    );
  }

  checkMpesaStatus(
    tenantId: string,
    checkoutRequestId: string,
    parentScopeUserId?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.mpesaStatusSvc.checkMpesaStatus(
      tenantId,
      checkoutRequestId,
      parentScopeUserId,
      actorScope,
    );
  }
}
