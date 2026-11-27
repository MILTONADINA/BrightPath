import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentsListBasic, fetchAcademicYears } from "@/lib/api/financial";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { Textarea } from "@/components/ui/textarea";
import { useCreateInvoice } from "@/hooks/useFees";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantInvoiceIssueDate } from "@/components/finance/invoice-issue-date";
import { isExactMoneyInRange } from "@/lib/exact-money";
import { OfflineFormBoundary } from "@/components/offline/OfflineFormBoundary";

const invoiceSchema = z.object({
  student_id: z.string().min(1, "Student is required"),
  academic_year_id: z.string().min(1, "Academic year is required"),
  // INV-MONEY-002: CreateInvoiceWithItemsDto.total_amount is @IsExactMoney — an
  // exact decimal string. Validate the typed text and send it verbatim; coercing
  // it through an IEEE float both broke the contract and could round the ledger figure.
  total_amount: z.string().min(1, "Amount is required").refine(
    (value) => isExactMoneyInRange(value, "0", "10000000"),
    { message: "Enter an amount up to 10,000,000 with at most 2 decimal places" },
  ),
  due_date: z.string().min(1, "Due date is required"),
  description: z.string().optional(),
});

type InvoiceFormData = z.infer<typeof invoiceSchema>;

export default function CreateInvoiceDialog() {
  const [open, setOpen] = useState(false);
  // R72-13: a STABLE idempotency key minted once per logical create. A double-
  // click / retry re-submits with the SAME key, so the backend returns
  // the existing invoice instead of double-billing the student (the old
  // `INV-${Date.now()}` invoice_number minted a fresh value each submit, so the
  // tenant+invoice_number unique never collided on a retry). Regenerated only
  // after a successful create or when the dialog is reopened for a new invoice.
  const [clientRequestId, setClientRequestId] = useState(() => crypto.randomUUID());
  const { toast } = useToast();
  const createInvoiceMut = useCreateInvoice();
  const isCreating = createInvoiceMut.isPending;
  const { profile } = useAuth();
  const { locale, isLoading: configLoading } = useTenantConfig();

  const form = useForm<InvoiceFormData>({
    resolver: zodFormResolver(invoiceSchema),
    defaultValues: {
      student_id: "",
      academic_year_id: "",
      total_amount: "",
      due_date: "",
      description: "",
    },
  });

  const { data: students } = useQuery({
    queryKey: ["students-list"],
    queryFn: () => fetchStudentsListBasic(),
  });

  const { data: academicYears } = useQuery({
    queryKey: ["academic-years-list"],
    queryFn: () => fetchAcademicYears(),
  });

  const onSubmit = (values: InvoiceFormData) => {
    if (configLoading) return;
    if (!profile?.school_id) {
      toast({
        title: "Error",
        description: "School information missing",
        variant: "destructive",
      });
      return;
    }

    // Derive invoice_number from the STABLE idempotency key (not Date.now()) so a
    // replay carries the same number AND the same client_request_id; the backend
    // dedups on the key first, the number second.
    const invoiceNumber = `INV-${clientRequestId.split("-")[0].toUpperCase()}`;
    createInvoiceMut.mutate({
      student_id: values.student_id,
      invoice_number: invoiceNumber,
      client_request_id: clientRequestId,
      total_amount: values.total_amount,
      // INV-TIME-001: invoices.issue_date is DATE, so "today" is the tenant's
      // calendar day, never the browser/UTC day. `description` is not a whitelisted top-level
      // key — it maps to `notes`. `school_id` is server-derived from the JWT, so
      // sending it tripped forbidNonWhitelisted (400 "school_id should not exist").
      issue_date: tenantInvoiceIssueDate(locale.timezone),
      due_date: values.due_date,
      notes: values.description,
      status: "pending",
      academic_year_id: values.academic_year_id,
    }, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
        // Mint a fresh key so the NEXT invoice is a distinct logical create.
        setClientRequestId(crypto.randomUUID());
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Invoice
        </Button>
      </DialogTrigger>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Create New Invoice</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <Box component="form"
            onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }}
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            <FormField
              control={form.control}
              name="student_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Student</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select student" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {students?.map((student) => (
                        <SelectItem key={student.id} value={student.id}>
                          {student.profiles?.full_name} - {student.admission_number}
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
              name="academic_year_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Academic Year</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select academic year" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {academicYears?.map((year) => (
                        <SelectItem key={year.id} value={year.id}>
                          {year.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <FormField
                control={form.control}
                name="total_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Amount ($)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" placeholder="0.00" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="due_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Due Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="e.g., Tuition fees for Fall semester 2024"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 2 }}>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <OfflineFormBoundary workflowId="finance.invoice.create" dataClass="finance_invoice"><Button type="submit" disabled={isCreating || configLoading}>
                {isCreating ? "Creating..." : "Create Invoice"}
              </Button></OfflineFormBoundary>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
