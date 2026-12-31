/**
 * Fee Structure Management
 * Configure school fee structures and pricing
 */

import { useState } from "react";
import { FeeStructureSummaryCards } from "./FeeStructureSummaryCards";
import { NewFeeReplaces, RecordReplacement } from "./FeeReplacement";
import { replacesFields } from "./collection/replacement-targets";
import { ErrorState } from "@/components/shared/ErrorState";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { useFeeStructures, useCreateFeeStructure, useAcademicYearsDirect, type FeeStructure } from "@/hooks/useFees";
import { isExactMoneyInRange, sumExactMoney } from "@/lib/exact-money";

import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { toast } from "sonner";

type NewFeeForm = {
  // INV-MONEY-002: `amount` is the user's typed decimal STRING all the way to
  // the request body — FinanceCreateFeeStructureDto.amount is @IsExactMoney and
  // rejects a JSON number, and parseFloat would round it before it left here.
  name: string; amount: string; is_active: boolean;
  category: FeeStructure["category"]; frequency: FeeStructure["billing_frequency"]; replaces: string;
};

const categoryColors: Record<string, SxProps<Theme>> = {
  tuition: { bgcolor: 'info.light', color: 'info.main' },
  boarding: { bgcolor: 'success.light', color: 'success.main' },
  transport: { bgcolor: 'warning.light', color: 'warning.main' },
  activity: { bgcolor: 'secondary.light', color: 'secondary.main' },
  exam: { bgcolor: 'error.light', color: 'error.main' },
  uniform: { bgcolor: 'warning.light', color: 'warning.main' },
  books: { bgcolor: 'info.light', color: 'info.main' },
  lunch: { bgcolor: 'secondary.light', color: 'secondary.main' },
  miscellaneous: { bgcolor: 'action.hover', color: 'text.secondary' },
};

const frequencyLabels: Record<string, string> = {
  one_time: "One Time", per_term: "Per Term", per_semester: "Per Semester", annual: "Annual", monthly: "Monthly",
};

const EMPTY_FEE: NewFeeForm = { name: "", amount: "", category: "tuition", frequency: "per_term", is_active: true, replaces: "" };

export default function FeeStructureManagement() {
  const { formatCurrency: formatTenantMoney, currency } = useTenantConfig();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newFee, setNewFee] = useState<NewFeeForm>(EMPTY_FEE);

  const { data: feeStructures, isLoading, error, refetch: refetchStructures } = useFeeStructures();
  const createFeeStructure = useCreateFeeStructure();
  const isCreating = createFeeStructure.isPending;
  const { data: academicYears, error: yearsError, refetch: refetchYears } = useAcademicYearsDirect();

  const amountValid = isExactMoneyInRange(newFee.amount, "0.01", "10000000");

  const academicYearId =
    academicYears?.find((y) => y.is_current)?.id ?? academicYears?.[0]?.id;

  const handleCreate = async () => {
    try {
      if (!academicYearId) return;
      if (!amountValid) return;
      await createFeeStructure.mutateAsync({
        academic_year_id: academicYearId,
        name: newFee.name,
        amount: newFee.amount,
        category: newFee.category,
        billing_frequency: newFee.frequency,
        is_mandatory: true,
        is_active: newFee.is_active,
        ...replacesFields(newFee.replaces),
      });
      setShowCreateDialog(false);
      setNewFee(EMPTY_FEE);
    } catch (error) {
      toast.error(`Could not create fee structure: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  // Error state
  const readError = error || yearsError;
  // INV-TRUTH-001: an academic-year outage is not a real empty selector that
  // should disable fee creation without explanation.
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void Promise.all([refetchStructures(), refetchYears()])}
      />
    );
  }
  const activeFees = feeStructures?.filter((f) => f.is_active) || [];
  const totalFees = sumExactMoney(
    activeFees.map((fee) => fee.amount),
    "active fee amount",
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Fee Structure"
          description="Configure school fees and pricing"
        />
        <Button onClick={() => setShowCreateDialog(true)}>
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Add Fee
        </Button>
      </Box>

      <FeeStructureSummaryCards
        totalItems={feeStructures?.length || 0}
        activeCount={activeFees.length}
        totalAmount={totalFees}
        formatMoney={formatTenantMoney}
      />

      {/* Fee Structure Table */}
      <Card>
        <CardHeader>
          <CardTitle>Fee Items</CardTitle>
          <CardDescription>
            {feeStructures?.length || 0} fee items configured
          </CardDescription>
        </CardHeader>
        <CardContent>
          {feeStructures && feeStructures.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fee Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {feeStructures.map((fee: FeeStructure) => (
                  <TableRow key={fee.id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {fee.name}
                      <RecordReplacement fee={fee} onRecorded={() => void refetchStructures()} />
                    </TableCell>
                    <TableCell>
                      <Badge sx={categoryColors[fee.category]}>
                        {fee.category}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatTenantMoney(fee.amount)}</TableCell>
                    <TableCell>{frequencyLabels[fee.billing_frequency] || fee.billing_frequency}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={fee.is_active ? "default" : "secondary"}>
                        {fee.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <AttachMoneyIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No fee items configured</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Add fee items to build your fee structure</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Fee Item</DialogTitle>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Fee Name</Label>
              <Input
                id="name"
                value={newFee.name}
                onChange={(e) => setNewFee({ ...newFee, name: e.target.value })}
                placeholder="e.g., Tuition Fee"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="amount">Amount ({currency.code})</Label>
              <Input
                id="amount"
                type="number"
                min={0.01}
                max={10000000}
                step="0.01"
                value={newFee.amount}
                onChange={(e) => setNewFee({ ...newFee, amount: e.target.value })}
              />
              {!amountValid && <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main' }}>Amount must be between 0.01 and 10,000,000 with at most 2 decimal places.</Box>}
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="category">Category</Label>
                <Select
                  value={newFee.category}
                  onValueChange={(value) => setNewFee({ ...newFee, category: value as NewFeeForm["category"], replaces: "" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tuition">Tuition</SelectItem>
                    <SelectItem value="boarding">Boarding</SelectItem>
                    <SelectItem value="transport">Transport</SelectItem>
                    <SelectItem value="activity">Activity</SelectItem>
                    <SelectItem value="exam">Exam</SelectItem>
                    <SelectItem value="uniform">Uniform</SelectItem>
                    <SelectItem value="books">Books</SelectItem>
                    <SelectItem value="lunch">Lunch</SelectItem>
                    <SelectItem value="miscellaneous">Miscellaneous</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="frequency">Frequency</Label>
                <Select
                  value={newFee.frequency}
                  onValueChange={(value) => setNewFee({ ...newFee, frequency: value as NewFeeForm["frequency"] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="one_time">One Time</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="per_term">Per Term</SelectItem>
                    <SelectItem value="per_semester">Per Semester</SelectItem>
                    <SelectItem value="annual">Annual</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
            </Box>
            <NewFeeReplaces year={academicYearId ?? ""} category={newFee.category}
              value={newFee.replaces} onChange={(replaces) => setNewFee({ ...newFee, replaces })} />
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={() => { void handleCreate(); /* handleCreate catches its own errors */ }} disabled={!newFee.name || !amountValid || isCreating}>
              {isCreating ? "Adding..." : "Add Fee"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
