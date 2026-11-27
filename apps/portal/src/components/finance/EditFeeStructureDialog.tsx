import { useEffect } from "react";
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
import { useUpdateFeeStructure } from "@/hooks/useFees";
import { useToast } from "@/hooks/useToast";
import type { FeeStructure } from "@/lib/api/financial";
import { Box } from "@mui/material";
import { feeCurrencyUnitLabel, type FeeCurrencyResolution } from "@/lib/fee-currency";
import { isExactMoneyInRange } from "@/lib/exact-money";

const feeStructureSchema = z.object({
  name: z.string().min(2, "Name is required"),
  // INV-MONEY-002: FinanceUpdateFeeStructureDto.amount is @IsExactMoney, so the typed text is validated and sent verbatim rather than coerced through a float.
  amount: z.string().min(1, "Amount is required").refine(
    (value) => isExactMoneyInRange(value, "0", "10000000"),
    { message: "Enter an amount up to 10,000,000 with at most 2 decimal places" },
  ),
  category: z.enum([
    "tuition",
    "boarding",
    "transport",
    "activity",
    "exam",
    "uniform",
    "books",
    "lunch",
    "miscellaneous",
  ]),
  billing_frequency: z.enum([
    "one_time",
    "per_term",
    "per_semester",
    "annual",
    "monthly",
  ]),
  is_mandatory: z.boolean().default(false),
});

type FeeStructureFormData = z.infer<typeof feeStructureSchema>;

interface EditFeeStructureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feeStructure: FeeStructure | null;
  feeCurrency?: FeeCurrencyResolution;
}

export function EditFeeStructureDialog({
  open,
  onOpenChange,
  feeStructure,
  feeCurrency,
}: EditFeeStructureDialogProps) {
  const { toast } = useToast();
  const updateFeeStructure = useUpdateFeeStructure();

  const form = useForm<FeeStructureFormData>({
    resolver: zodFormResolver(feeStructureSchema),
    defaultValues: {
      name: "",
      amount: "",
      category: "tuition",
      billing_frequency: "per_term",
      is_mandatory: false,
    },
  });

  // Hydrate the form whenever a fee structure is opened for editing.
  useEffect(() => {
    if (feeStructure) {
      form.reset({
        name: feeStructure.name,
        amount: String(feeStructure.amount ?? ""),
        category: feeStructure.category,
        billing_frequency: feeStructure.billing_frequency,
        is_mandatory: Boolean(feeStructure.is_mandatory),
      });
    }
  }, [feeStructure, form]);

  const onSubmit = (data: FeeStructureFormData) => {
    if (!feeStructure) return;

    updateFeeStructure.mutate(
      {
        id: feeStructure.id,
        data: {
          name: data.name,
          amount: data.amount,
          category: data.category,
          billing_frequency: data.billing_frequency,
          is_mandatory: data.is_mandatory,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Fee structure updated" });
          onOpenChange(false);
        },
        onError: (error: unknown) => {
          toast({
            title: "Failed to update fee structure",
            description:
              error instanceof Error ? error.message : "Please try again.",
            variant: "destructive",
          });
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: "md" }}>
        <DialogHeader>
          <DialogTitle>Edit Fee Structure</DialogTitle>
          <DialogDescription>
            Update the details of this fee type
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Box
            component="form"
            onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }}
            sx={{ display: "flex", flexDirection: "column", gap: 2 }}
          >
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
                  {/* INV-MONEY-001: editing a stored amount without its tenant unit invites cross-currency mistakes. */}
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
                    value={field.value}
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
              name="billing_frequency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Billing Frequency</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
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
              name="is_mandatory"
              render={({ field }) => (
                <FormItem
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    flexDirection: "row",
                    gap: 1,
                  }}
                >
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel sx={{ fontWeight: 400 }}>
                    Mandatory (applied to all students)
                  </FormLabel>
                </FormItem>
              )}
            />

            <Box
              sx={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 1.5,
                pt: 2,
              }}
            >
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateFeeStructure.isPending}>
                {updateFeeStructure.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
