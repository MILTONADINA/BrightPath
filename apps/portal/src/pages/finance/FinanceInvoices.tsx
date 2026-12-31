import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreateInvoiceDialog } from "@/components/fees/InvoiceDialog";
import { BulkInvoiceDialog } from "@/components/fees/BulkInvoiceDialog";
import { useStudents } from "@/hooks/useStudents";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import InvoicesTable from "@/components/finance/InvoicesTable";
import { Input } from "@/components/ui/input";
import Box from "@mui/material/Box";
import { visuallyHidden } from "@mui/utils";

const FinanceInvoices = () => {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    data: students,
    isLoading: isLoadingStudents,
    error: studentsError,
    refetch: refetchStudents,
  } = useStudents();

  // Deep-link support for finance quick actions / contextual drill-downs:
  //   ?action=create   -> auto-open the create-invoice dialog (empty-state CTA,
  //                        FinanceQuickActions)
  //   ?status=overdue   -> pre-filter the list (PrincipalDashboard "View overdue fees")
  // Params are consumed on mount and then stripped so refresh/back doesn't replay them.
  useEffect(() => {
    const action = searchParams.get("action");
    const status = searchParams.get("status");
    if (action === "create" || action === "new") {
      setCreateDialogOpen(true);
    }
    if (status) {
      setStatusFilter(status);
    }
    if (action || status) {
      const next = new URLSearchParams(searchParams);
      next.delete("action");
      next.delete("status");
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Invoices</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Create and manage student invoices
          </Box>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          New Invoice
        </Button>
      </Box>

      <Tabs defaultValue="list" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="list">All Invoices</TabsTrigger>
          <TabsTrigger value="actions">Creation Tools</TabsTrigger>
        </TabsList>

        <TabsContent value="list" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <CardTitle>Invoice List</CardTitle>
                  <CardDescription>
                    View and manage all student invoices
                  </CardDescription>
                </div>
                <Box sx={{ position: 'relative', width: '256px' }}>
                  <SearchIcon sx={{ position: 'absolute', top: 10, left: 8, fontSize: 16, color: 'text.secondary' }} />
                  <Input
                    placeholder="Search loaded invoices..."
                    sx={{ pl: 4 }}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </Box>
              </Box>
            </CardHeader>
            <CardContent>
              {statusFilter && (
                <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Filtered by status:
                  </Box>
                  <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 600, textTransform: 'capitalize' }}>
                    {statusFilter}
                  </Box>
                  <Button variant="ghost" size="sm" onClick={() => setStatusFilter("")}>
                    Clear
                  </Button>
                </Box>
              )}
              <InvoicesTable searchQuery={searchQuery} statusFilter={statusFilter || undefined} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="actions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <section aria-labelledby="invoice-options-heading">
            <Box component="h2" id="invoice-options-heading" sx={visuallyHidden}>Invoice Creation Options</Box>
            <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
              <Card>
                <CardHeader>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <DescriptionIcon sx={{ height: 20, width: 20 }} />
                    Single Invoice
                  </CardTitle>
                  <CardDescription>
                    Check the student's existing invoices first. Single invoices are outside the batch duplicate check.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="outline" sx={{ width: '100%' }} onClick={() => setCreateDialogOpen(true)}>
                    Create Invoice
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <UploadIcon sx={{ height: 20, width: 20 }} />
                    Bulk Billing
                  </CardTitle>
                  <CardDescription>Bill by class, program, or term</CardDescription>
                </CardHeader>
                <CardContent>
                  {studentsError ? (
                    <Box
                      role="alert"
                      sx={{ borderRadius: 1, bgcolor: 'error.light', p: 1.5, mb: 1.5 }}
                    >
                      <Box component="p" sx={{ fontSize: '0.875rem', mb: 1 }}>
                        Student data is unavailable for Bulk Billing.
                      </Box>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => { void refetchStudents(); }}
                      >
                        Retry student data
                      </Button>
                    </Box>
                  ) : isLoadingStudents ? (
                    <Box role="status" sx={{ fontSize: '0.875rem', mb: 1.5 }}>
                      Loading students for bulk billing...
                    </Box>
                  ) : students?.length === 0 ? (
                    <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
                      No students available for bulk billing.
                    </Box>
                  ) : null}
                  <Button
                    variant="outline"
                    sx={{ width: '100%' }}
                    onClick={() => setBulkDialogOpen(true)}
                    disabled={
                      isLoadingStudents ||
                      Boolean(studentsError) ||
                      !students ||
                      students.length === 0
                    }
                  >
                    Bulk Billing
                  </Button>
                </CardContent>
              </Card>
            </Box>
          </section>
        </TabsContent>
      </Tabs>

      {/* Create Invoice Dialog */}
      <CreateInvoiceDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />

      {/* Bulk Invoice Dialog */}
      {students && !studentsError && !isLoadingStudents && (
        <BulkInvoiceDialog
          open={bulkDialogOpen}
          onOpenChange={setBulkDialogOpen}
          students={students}
        />
      )}
    </Box>
  );
};

export default FinanceInvoices;
