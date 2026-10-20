import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  searchStudentsForFees,
  fetchStudentFeeInvoices,
  fetchPaymentsByInvoiceIds,
} from "@/lib/api/financial";
import { useQuery } from "@tanstack/react-query";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { toast } from "sonner";
import { Box } from "@mui/material";
import { FeeSummaryCards } from "./FeeSummaryCards";
import { FeeInvoicesTable, FeeRecentPaymentsTable } from "./FeeInvoicesTable";
import { resolveFeeAggregateCurrency } from "@/lib/fee-currency";
import { subtractExactMoney, sumExactMoney } from "@/lib/exact-money";

const searchSchema = z.string()
  .trim()
  .min(2, "Search term must be at least 2 characters")
  .max(100, "Search term must be less than 100 characters");

export function StudentFeeSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const navigate = useNavigate();

  const { data: students, isLoading: studentsLoading } = useQuery({
    queryKey: ["student-fee-search", activeSearch],
    queryFn: () => searchStudentsForFees(activeSearch),
    enabled: activeSearch.length >= 2,
  });

  const { data: studentFees, isLoading: feesLoading } = useQuery({
    queryKey: ["student-fees-summary", students?.[0]?.id],
    queryFn: async () => {
      if (!students || students.length === 0) return null;
      const studentId = students[0].id;

      const invoices = await fetchStudentFeeInvoices(studentId) as Array<{
        id: string; invoice_number: string; total_amount: string; paid_amount: string;
        currency?: string | null; status: string; due_date: string; created_at: string; terms?: { name: string } | null;
      }>;

      const invoiceIds = (invoices || []).map(i => i.id);
      const payments = invoiceIds.length > 0
        ? await fetchPaymentsByInvoiceIds(invoiceIds) as Array<{
            id: string; amount: string; method: string; status: string;
            currency?: string | null; payment_reference: string; paid_at: string; created_at: string;
          }>
        : [];

      // INV-MONEY-001/002: preserve row units and do not manufacture one cross-currency total.
      const currencyResolution = resolveFeeAggregateCurrency(invoices || []);
      const canAggregate = currencyResolution.kind === "single" || currencyResolution.kind === "empty";
      const totalInvoiced = canAggregate
        ? sumExactMoney(invoices.map((invoice) => invoice.total_amount), "student invoice total")
        : "0.00";
      const totalPaid = canAggregate
        ? sumExactMoney(invoices.map((invoice) => invoice.paid_amount || "0.00"), "student paid total")
        : "0.00";

      return {
        invoices: invoices || [],
        payments: payments || [],
        summary: {
          totalInvoiced,
          totalPaid,
          totalBalance: subtractExactMoney(totalInvoiced, totalPaid) ?? "0.00",
          currencyResolution,
          invoiceCount: invoices?.length || 0,
          paidCount: invoices?.filter(i => i.status === "paid").length || 0,
          pendingCount: invoices?.filter(i => i.status === "pending").length || 0,
        },
      };
    },
    enabled: students && students.length > 0,
  });

  const handleSearch = () => {
    setValidationError(null);
    try {
      const validated = searchSchema.parse(searchTerm);
      setActiveSearch(validated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const message = error.issues[0]?.message ?? "Invalid search input";
        setValidationError(message);
        toast.error(message);
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Search Section */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.125rem' } }}>
            <SearchIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            Search Student Fee Profile
          </CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { sm: 0.5 } }}>
            Search by student name or admission number to view their fee details
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: { sm: 1 } }}>
            <Box sx={{ flex: 1 }}>
              <Input
                placeholder="Enter student name or admission number..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setValidationError(null); }}
                onKeyPress={handleKeyPress}
                maxLength={100}
                sx={{ minHeight: { xs: '56px', sm: '48px', md: '40px' }, fontSize: { xs: '1.125rem', sm: '1rem', md: '0.875rem' }, ...(validationError ? { borderColor: 'error.main' } : {}) }}
              />
              {validationError && (
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'error.main', mt: { sm: 0.5 } }}>{validationError}</Box>
              )}
            </Box>
            <Button onClick={handleSearch} disabled={searchTerm.length < 2} sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}>
              <SearchIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { sm: 1 } }} />
              Search
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Results Section */}
      {activeSearch && (
        <>
          {studentsLoading ? (
            <Card><CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}><LoadingSpinner /></CardContent></Card>
          ) : students && students.length > 0 ? (
            <>
              <Card>
                <CardHeader>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box sx={{ height: 48, width: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.50' }}>
                        <PersonIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
                      </Box>
                      <div>
                        <CardTitle>{students[0].profiles?.full_name}</CardTitle>
                        <CardDescription>
                          Admission No: {students[0].admission_number}
                          {students[0].profiles?.email && ` \u2022 ${students[0].profiles.email}`}
                        </CardDescription>
                      </div>
                    </Box>
                    <Button variant="outline" onClick={() => { void navigate(`/students/${students[0].id}/details`); }}>
                      View Full Profile
                    </Button>
                  </Box>
                </CardHeader>
              </Card>

              {feesLoading ? (
                <Card><CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}><LoadingSpinner /></CardContent></Card>
              ) : studentFees ? (
                <>
                  <FeeSummaryCards summary={studentFees.summary} />
                  <FeeInvoicesTable invoices={studentFees.invoices} />
                  <FeeRecentPaymentsTable payments={studentFees.payments} />
                </>
              ) : (
                <Alert>
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>No fee information found for this student</AlertDescription>
                </Alert>
              )}
            </>
          ) : (
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                No students found matching "{activeSearch}". Try a different search term.
              </AlertDescription>
            </Alert>
          )}
        </>
      )}
    </Box>
  );
}
