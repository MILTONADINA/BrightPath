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
import Box from "@mui/material/Box";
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Fee Management & Invoicing"
        description="Manage student fees, invoices, and payment records"
      />

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={() => setCreateDialogOpen(true)}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Create Invoice
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <PeopleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Bulk Actions
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setBulkDialogOpen(true)}>
                <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Bulk Generate Invoices
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Box>
      </Box>

      <FinanceStats />

      <Tabs defaultValue="invoices" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="invoices" sx={{ gap: 1 }}>
            <ReceiptIcon sx={{ height: 16, width: 16 }} />
            Invoices
          </TabsTrigger>
          <TabsTrigger value="payments" sx={{ gap: 1 }}>
            <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
            Payments
          </TabsTrigger>
        </TabsList>

        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <CardTitle>Search</CardTitle>
            </Box>
            <Box sx={{ position: 'relative', mt: 2 }}>
              <SearchIcon className="top-1/2 transform -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search by student name, invoice number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 5, minHeight: '44px' }}
              />
            </Box>
          </CardHeader>
          <CardContent>
            <TabsContent value="invoices" sx={{ mt: 0 }}>
              <InvoicesTable searchQuery={searchQuery} />
            </TabsContent>
            <TabsContent value="payments" sx={{ mt: 0 }}>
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
    </Box>
  );
}
