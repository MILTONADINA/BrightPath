/**
 * Finance Invoice Creation Flow
 * Matches specification: Student selection (single/bulk), fee items, terms & due date,
 * generate invoices, send notifications option, print option
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DescriptionIcon from "@mui/icons-material/Description";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PrintIcon from "@mui/icons-material/Print";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SearchIcon from "@mui/icons-material/Search";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import InvoicesTable from "@/components/finance/InvoicesTable";
import PaymentsTable from "@/components/finance/PaymentsTable";
import { CreateInvoiceDialog } from "@/components/fees/InvoiceDialog";
import { BulkInvoiceDialog } from "@/components/fees/BulkInvoiceDialog";
import FinanceStats from "@/components/finance/FinanceStats";
import { useStudents } from "@/hooks/useStudents";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function InvoicesManagement() {
  const [searchQuery, setSearchQuery] = useState("");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const { data: students } = useStudents();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Management & Invoicing"
        description="Manage student fees, invoices, and payment records"
      />

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button onClick={() => setCreateDialogOpen(true)}>
            <AddIcon className="mr-2 h-4 w-4" />
            Create Invoice
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <PeopleIcon className="mr-2 h-4 w-4" />
                Bulk Actions
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setBulkDialogOpen(true)}>
                <DescriptionIcon className="mr-2 h-4 w-4" />
                Bulk Generate Invoices
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <FinanceStats />

      <Tabs defaultValue="invoices" className="space-y-4">
        <TabsList>
          <TabsTrigger value="invoices" className="gap-2">
            <ReceiptIcon className="h-4 w-4" />
            Invoices
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-2">
            <AttachMoneyIcon className="h-4 w-4" />
            Payments
          </TabsTrigger>
        </TabsList>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Search</CardTitle>
            </div>
            <div className="relative mt-4">
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by student name, invoice number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 min-h-[44px]"
              />
            </div>
          </CardHeader>
          <CardContent>
            <TabsContent value="invoices" className="mt-0">
              <InvoicesTable searchQuery={searchQuery} />
            </TabsContent>
            <TabsContent value="payments" className="mt-0">
              <PaymentsTable searchQuery={searchQuery} />
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>

      {/* Create Invoice Dialog */}
      <CreateInvoiceDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />

      {/* Bulk Invoice Dialog */}
      {students && (
        <BulkInvoiceDialog
          open={bulkDialogOpen}
          onOpenChange={setBulkDialogOpen}
          students={students}
        />
      )}
    </div>
  );
}
