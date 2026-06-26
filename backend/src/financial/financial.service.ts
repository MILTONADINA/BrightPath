import { Injectable } from '@nestjs/common';
import { FinancialFeesService } from './financial-fees.service';
import { FinancialPaymentsService } from './financial-payments.service';
import { FinancialMpesaService } from './financial-mpesa.service';
import { FinancialMpesaStatusService } from './financial-mpesa-status.service';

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

  createFeeStructure(tenantId: string, data: Record<string, unknown>) {
    return this.feesSvc.createFeeStructure(tenantId, data);
  }

  findAllFeeStructures(tenantId: string) {
    return this.feesSvc.findAllFeeStructures(tenantId);
  }

  updateFeeStructure(
    tenantId: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    return this.feesSvc.updateFeeStructure(tenantId, id, data);
  }

  deleteFeeStructure(tenantId: string, id: string) {
    return this.feesSvc.deleteFeeStructure(tenantId, id);
  }

  // ============================================================================
  // INVOICES
  // ============================================================================

  createInvoice(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    return this.feesSvc.createInvoice(tenantId, userId, data);
  }

  findAllInvoices(
    tenantId: string,
    query: Record<string, unknown>,
    parentScopeUserId?: string,
  ) {
    return this.feesSvc.findAllInvoices(tenantId, query, parentScopeUserId);
  }

  findOneInvoice(tenantId: string, id: string, parentScopeUserId?: string) {
    return this.feesSvc.findOneInvoice(tenantId, id, parentScopeUserId);
  }

  updateInvoice(tenantId: string, id: string, data: Record<string, unknown>) {
    return this.feesSvc.updateInvoice(tenantId, id, data);
  }

  // ============================================================================
  // PAYMENTS
  // ============================================================================

  recordPayment(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    return this.paymentsSvc.recordPayment(tenantId, userId, data);
  }

  findAllPayments(tenantId: string, query: Record<string, unknown>) {
    return this.paymentsSvc.findAllPayments(tenantId, query);
  }

  getReceipt(tenantId: string, id: string, parentScopeUserId?: string) {
    return this.paymentsSvc.getReceipt(tenantId, id, parentScopeUserId);
  }

  // ============================================================================
  // STATS
  // ============================================================================

  getFeeStats(tenantId: string) {
    return this.paymentsSvc.getFeeStats(tenantId);
  }

  // ============================================================================
  // M-PESA
  // ============================================================================

  initiateMpesaPayment(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
    userRoles: string[] = [],
  ) {
    return this.mpesaSvc.initiateMpesaPayment(
      tenantId,
      userId,
      data,
      userRoles,
    );
  }

  checkMpesaStatus(
    tenantId: string,
    checkoutRequestId: string,
    parentScopeUserId?: string,
  ) {
    return this.mpesaStatusSvc.checkMpesaStatus(
      tenantId,
      checkoutRequestId,
      parentScopeUserId,
    );
  }
}
