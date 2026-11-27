import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import * as z from "zod";
import { FEE_CATEGORIES, BILLING_FREQUENCIES } from "@/lib/constants/finance";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useCreateFeeStructure, useAcademicYearsDirect } from "@/hooks/useFees";
import { Box } from "@mui/material";
import { feeCurrencyUnitLabel, type FeeCurrencyResolution } from "@/lib/fee-currency";
import { isExactMoneyInRange } from "@/lib/exact-money";
import { ErrorState } from "@/components/shared/ErrorState";

const feeStructureSchema = z.object({
  name: z.string().min(2, "Name is required"),
  // INV-MONEY-002: the typed text IS the wire value. FinanceCreateFeeStructureDto
  // .amount is @IsExactMoney, so validate the string here instead of coercing it
  // through an IEEE float, which could post a silently rounded amount.
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine((value) => isExactMoneyInRange(value, "0.01", "10000000"), {
      message: "Enter an amount between 0.01 and 10,000,000 with at most 2 decimal places",
    }),
  category: z.enum(["tuition", "boarding", "transport", "activity", "exam", "uniform", "books", "lunch", "miscellaneous"]),
  frequency: z.enum(["one_time", "per_term", "per_semester", "annual", "monthly"]),
  is_active: z.boolean().default(true),
});

type FeeStructureFormData = z.infer<typeof feeStructureSchema>;

interface CreateFeeStructureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feeCurrency?: FeeCurrencyResolution;
}

export function CreateFeeStructureDialog({
  open,
  onOpenChange,
  feeCurrency,
}: CreateFeeStructureDialogProps) {
  const createFeeStructure = useCreateFeeStructure();
  const isCreating = createFeeStructure.isPending;
  const { data: academicYears, error: yearsError, refetch: refetchYears } = useAcademicYearsDirect();

  const form = useForm<FeeStructureFormData>({
    resolver: zodFormResolver(feeStructureSchema),
    defaultValues: {
      name: "",
      amount: "",
      category: "tuition",
      frequency: "per_term",
      is_active: true,
    },
  });

  const onSubmit = async (data: FeeStructureFormData) => {
    const academicYearId =
      academicYears?.find((y) => y.is_current)?.id ?? academicYears?.[0]?.id;
    if (!academicYearId) return;

    try {
      await createFeeStructure.mutateAsync({
        academic_year_id: academicYearId,
        name: data.name,
        amount: data.amount,
        category: data.category,
        billing_frequency: data.frequency,
        is_mandatory: true,
        is_active: data.is_active,
      });
      form.reset();
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create fee structure");
    }
  };

  // INV-TRUTH-001: a rejected academic-year read is not an empty selector and
  // must not leave an apparently operable create action that silently no-ops.
  if (yearsError) return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent>
    <ErrorState error={yearsError} title="Failed to load academic years" retry={() => void refetchYears()} />
  </DialogContent></Dialog>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'md' }}>
        <DialogHeader>
          <DialogTitle>Create Fee Structure</DialogTitle>
          <DialogDescription>
            Define a new fee type for students
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Box component="form" onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Fee Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g., Term 1 Tuition, Lab Fee"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  {/* INV-MONEY-001: an amount input must name the tenant ledger unit, never imply a universal default. */}
                  <FormLabel>Amount ({feeCurrencyUnitLabel(feeCurrency)})</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {FEE_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="frequency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Billing Frequency</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {BILLING_FREQUENCIES.map((freq) => (
                        <SelectItem key={freq.value} value={freq.value}>
                          {freq.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem sx={{ display: 'flex', alignItems: 'center', flexDirection: 'column', gap: 0 }}>
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel sx={{ fontWeight: 400 }}>
                    Active (can be assigned to students)
                  </FormLabel>
                </FormItem>
              )}
            />

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, pt: 2 }}>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? "Creating..." : "Create Structure"}
              </Button>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
