import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { useQuery } from "@tanstack/react-query";
import { studentPortalService } from "@/lib/api/student-portal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { formatFeeAggregate, resolveFeeAggregateCurrency } from "@/lib/fee-currency";
import Box from "@mui/material/Box";
import { InvoicesTable, PaymentHistoryTable } from "./ChildFeesComponents";
import { NON_OWING_INVOICE_STATUSES } from "@/lib/constants/finance";

const ChildFees = () => {
  const { profile } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>("");

  const {
    data: childrenData,
    isLoading: childrenLoading,
    error: childrenError,
    refetch: refetchChildren,
  } = useChildrenForParent(profile?.id || "");

  type StudentWithProfile = {
    id: string;
    admission_number?: string | null;
    profiles?: {
      id?: string;
      full_name?: string | null;
    } | null;
    enrollments?: Array<{
      id?: string;
      class_id?: string | null;
      classes?: {
        name?: string | null;
      } | null;
    }> | null;
  };

  const children = childrenData?.map((s: StudentWithProfile) => ({
    id: s.id,
    name: s.profiles?.full_name || "Unknown",
    admissionNumber: s.admission_number || "",
    class: s.enrollments?.[0]?.classes?.name || "Not assigned",
    profileId: s.profiles?.id || "",
  })) || [];

  if (children.length === 1 && !selectedChildId) {
    setSelectedChildId(children[0].id);
  }

  const {
    data: invoices,
    isLoading: invoicesLoading,
    error: invoicesError,
    refetch: refetchInvoices,
  } = useQuery({
    queryKey: ["child-invoices", selectedChildId, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedChildId || !profile?.tenant_id) return [];
      // getStudentInvoices, not getChildInvoices. The latter exists only as a
      // RUNTIME augmentation (communication.ts does `Object.assign(core, …)`
      // behind a side-effect import), so TypeScript cannot see it and the whole
      // call site was unchecked — no argument-order or shape checking at all,
      // on the page that tells a parent what they owe. This member is on the
      // declared type and maps amount_paid -> paid_amount identically.
      return studentPortalService.getStudentInvoices(selectedChildId, profile.tenant_id);
    },
    enabled: !!selectedChildId && !!profile?.tenant_id,
  });

  const { data: payments, isLoading: paymentsLoading, error: paymentsError, refetch: refetchPayments } = useQuery({
    queryKey: ["child-payments", selectedChildId, profile?.tenant_id, invoices],
    queryFn: async () => {
      if (!selectedChildId || !profile?.tenant_id || !invoices) return [];
      const invoiceIds = invoices.map((inv) => inv.id);
      return studentPortalService.getStudentPayments(invoiceIds, profile.tenant_id);
    },
    enabled: !!selectedChildId && !!profile?.tenant_id && !!invoices,
  });

  const selectedChild = children.find(c => c.id === selectedChildId);

  // VOIDED invoices are not debt. This list carries every status — the
  // endpoint passes `undefined` for status, so invoice-list-where.helper adds
  // no predicate — and reducing over all of it counted cancelled, refunded and
  // draft invoices into what a parent is told they owe. The invoice TABLE below
  // stays unfiltered so a void is still visible as a row.
  const owing = (invoices ?? []).filter(
    (inv) => !NON_OWING_INVOICE_STATUSES.has(String(inv.status ?? "").toLowerCase()),
  );

  const totalOwed = owing.reduce((sum, inv) => {
    const total = Number(inv.total_amount || 0);
    const paid = Number(inv.paid_amount || 0);
    return sum + (total - paid);
  }, 0);

  const totalPaid = owing.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0);
  const totalInvoiced = owing.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
  // These three tiles sum across EVERY owing invoice, so no single row's unit
  // describes them. Taking owing[0].currency stamped whichever invoice happened
  // to sort first onto a cross-currency sum — a school billing both KES and USD
  // saw "KSh 1,300,000" for KES 300,000 + USD 10,000. The resolver renders
  // "Mixed currencies" instead, exactly as StatementDialog already does.
  const feeCurrency = resolveFeeAggregateCurrency(owing);

  if (childrenLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 128, width: '100%' }} />
      </Box>
    );
  }

  if (childrenError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Fees &amp; Payments</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            View statements, pay fees, and access receipts
          </Box>
        </div>
        <ErrorState error={childrenError} retry={() => refetchChildren()} />
      </Box>
    );
  }

  if (children.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Fees &amp; Payments</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            View statements, pay fees, and access receipts
          </Box>
        </div>
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No children found. Please contact the school administrator to link your child's account.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Fees &amp; Payments</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            View statements, pay fees, and access receipts
          </Box>
        </div>
      </Box>

      {children.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.name} ({child.class})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {!selectedChildId ? (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Please select a child to view their fees.
          </AlertDescription>
        </Alert>
      ) : invoicesError || paymentsError ? (
        // INV-TRUTH-001: a failed payment-history read is not a genuine empty
        // history; keep both linked finance reads retryable as one view.
        <ErrorState error={invoicesError ?? paymentsError} retry={() => { void Promise.all([refetchInvoices(), refetchPayments()]); }} />
      ) : (
        <>
          {/* Financial Summary Cards */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding Balance</CardTitle>
                <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatFeeAggregate(totalOwed, feeCurrency)}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Amount due</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Paid</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatFeeAggregate(totalPaid, feeCurrency)}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Payments received</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invoiced</CardTitle>
                <ReceiptIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatFeeAggregate(totalInvoiced, feeCurrency)}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{selectedChild?.name}</Box>
              </CardContent>
            </Card>
          </Box>

          <InvoicesTable invoices={invoices} isLoading={invoicesLoading} childName={selectedChild?.name} />
          <PaymentHistoryTable payments={payments} isLoading={paymentsLoading} studentId={selectedChildId} />
        </>
      )}
    </Box>
  );
};

export default ChildFees;
