import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  DollarSign, 
  TrendingUp, 
  AlertCircle, 
  CheckCircle2, 
  Search,
  Plus,
  Download,
  Send
} from "lucide-react";

const Fees = () => {
  // Demo data
  const stats = [
    { 
      label: "Total Collected", 
      value: "KES 2.4M", 
      change: "+12% this month",
      icon: DollarSign,
      color: "text-success"
    },
    { 
      label: "Pending", 
      value: "KES 450K", 
      change: "32 invoices",
      icon: AlertCircle,
      color: "text-destructive"
    },
    { 
      label: "Overdue", 
      value: "KES 180K", 
      change: "15 students",
      icon: AlertCircle,
      color: "text-destructive"
    },
    { 
      label: "Collection Rate", 
      value: "84.2%", 
      change: "+3.5% from last term",
      icon: TrendingUp,
      color: "text-primary"
    },
  ];

  const recentPayments = [
    {
      id: "PAY001",
      student: "Sarah Mwangi",
      amount: "KES 15,000",
      method: "M-Pesa",
      date: "2025-01-28",
      status: "Completed",
      ref: "QAB7C8D9E0"
    },
    {
      id: "PAY002",
      student: "John Ochieng",
      amount: "KES 22,500",
      method: "Bank Transfer",
      date: "2025-01-27",
      status: "Completed",
      ref: "BTX456789"
    },
    {
      id: "PAY003",
      student: "Mary Kamau",
      amount: "KES 15,000",
      method: "MTN MoMo",
      date: "2025-01-26",
      status: "Pending",
      ref: "MTN789012"
    },
  ];

  const outstandingInvoices = [
    {
      id: "INV001",
      student: "David Njoroge",
      class: "Form 3A",
      amount: "KES 22,500",
      dueDate: "2025-02-01",
      status: "Overdue",
      daysOverdue: 5
    },
    {
      id: "INV002",
      student: "Faith Wanjiru",
      class: "Grade 10B",
      amount: "KES 18,000",
      dueDate: "2025-02-10",
      status: "Pending",
      daysOverdue: 0
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold">Fee Management</h1>
            <p className="text-muted-foreground">
              Track payments, manage invoices, and reconcile accounts
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4" />
              Export Report
            </Button>
            <Button variant="accent">
              <Plus className="mr-2 h-4 w-4" />
              New Invoice
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          {stats.map((stat, index) => (
            <Card key={index} className="transition-all hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>{stat.label}</CardDescription>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <p className={`text-3xl font-bold ${stat.color}`}>{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.change}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="payments" className="space-y-4">
          <TabsList>
            <TabsTrigger value="payments">Recent Payments</TabsTrigger>
            <TabsTrigger value="outstanding">Outstanding Invoices</TabsTrigger>
            <TabsTrigger value="reports">Financial Reports</TabsTrigger>
          </TabsList>

          <TabsContent value="payments" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <CardTitle>Recent Payments</CardTitle>
                    <CardDescription>Latest fee payments from students</CardDescription>
                  </div>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search payments..."
                      className="pl-10 w-full md:w-[300px]"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Payment ID</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentPayments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell className="font-medium">{payment.id}</TableCell>
                        <TableCell>{payment.student}</TableCell>
                        <TableCell className="font-semibold">{payment.amount}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{payment.method}</Badge>
                        </TableCell>
                        <TableCell>{payment.date}</TableCell>
                        <TableCell className="font-mono text-xs">{payment.ref}</TableCell>
                        <TableCell>
                          <Badge
                            variant={payment.status === "Completed" ? "default" : "secondary"}
                          >
                            {payment.status === "Completed" && (
                              <CheckCircle2 className="mr-1 h-3 w-3" />
                            )}
                            {payment.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm">
                            View Receipt
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="outstanding" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Outstanding Invoices</CardTitle>
                <CardDescription>
                  Unpaid and overdue fee invoices requiring follow-up
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice ID</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {outstandingInvoices.map((invoice) => (
                      <TableRow key={invoice.id}>
                        <TableCell className="font-medium">{invoice.id}</TableCell>
                        <TableCell>{invoice.student}</TableCell>
                        <TableCell>{invoice.class}</TableCell>
                        <TableCell className="font-semibold text-destructive">
                          {invoice.amount}
                        </TableCell>
                        <TableCell>{invoice.dueDate}</TableCell>
                        <TableCell>
                          <Badge
                            variant={invoice.status === "Overdue" ? "destructive" : "secondary"}
                          >
                            {invoice.status}
                            {invoice.daysOverdue > 0 && ` (${invoice.daysOverdue}d)`}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" size="sm">
                              <Send className="mr-1 h-3 w-3" />
                              Remind
                            </Button>
                            <Button variant="ghost" size="sm">
                              View
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="reports" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Financial Reports</CardTitle>
                <CardDescription>
                  Generate comprehensive fee collection reports
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  <Button variant="outline" className="h-auto flex-col gap-2 p-6">
                    <Download className="h-6 w-6" />
                    <span className="font-semibold">Monthly Collection Report</span>
                    <span className="text-xs text-muted-foreground">
                      Detailed breakdown of collections
                    </span>
                  </Button>
                  <Button variant="outline" className="h-auto flex-col gap-2 p-6">
                    <Download className="h-6 w-6" />
                    <span className="font-semibold">Outstanding Balances</span>
                    <span className="text-xs text-muted-foreground">
                      List of all pending payments
                    </span>
                  </Button>
                  <Button variant="outline" className="h-auto flex-col gap-2 p-6">
                    <Download className="h-6 w-6" />
                    <span className="font-semibold">Payment Methods Analysis</span>
                    <span className="text-xs text-muted-foreground">
                      M-Pesa vs Bank vs Cash
                    </span>
                  </Button>
                  <Button variant="outline" className="h-auto flex-col gap-2 p-6">
                    <Download className="h-6 w-6" />
                    <span className="font-semibold">Term Financial Summary</span>
                    <span className="text-xs text-muted-foreground">
                      Complete term overview
                    </span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Fees;
