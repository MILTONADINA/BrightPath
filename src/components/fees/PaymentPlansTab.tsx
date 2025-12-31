import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreatePaymentPlanDialog } from "./PaymentPlanDialog";

export function PaymentPlansTab() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  // Mock data
  const paymentPlans = [
    {
      id: "1",
      studentName: "John Kamau",
      admissionNumber: "2024/001",
      totalAmount: 150000,
      paidAmount: 80000,
      installments: [
        { amount: 50000, dueDate: "2024-01-15", status: "paid", paidDate: "2024-01-10" },
        { amount: 50000, dueDate: "2024-04-15", status: "paid", paidDate: "2024-04-12" },
        { amount: 50000, dueDate: "2024-07-15", status: "pending", paidDate: null },
      ],
      status: "active",
    },
    {
      id: "2",
      studentName: "Sarah Wanjiku",
      admissionNumber: "2024/002",
      totalAmount: 180000,
      paidAmount: 120000,
      installments: [
        { amount: 60000, dueDate: "2024-01-15", status: "paid", paidDate: "2024-01-12" },
        { amount: 60000, dueDate: "2024-04-15", status: "paid", paidDate: "2024-04-10" },
        { amount: 60000, dueDate: "2024-07-15", status: "pending", paidDate: null },
      ],
      status: "active",
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid":
        return "default";
      case "pending":
        return "secondary";
      case "overdue":
        return "destructive";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid":
        return <CheckCircleIcon className="h-4 w-4 text-success" />;
      case "pending":
        return <AccessTimeIcon className="h-4 w-4 text-warning" />;
      case "overdue":
        return <AccessTimeIcon className="h-4 w-4 text-destructive" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 sm:gap-4 md:gap-3">
        <div className="flex-1 min-w-0">
          <h2 className="text-3xl sm:text-2xl md:text-2xl font-bold">Payment Plans</h2>
          <p className="text-lg sm:text-base md:text-muted-foreground mt-2 sm:mt-1">
            Manage installment payment plans for students
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)} className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation">
          <AddIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 mr-3 sm:mr-2" />
          Create Payment Plan
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-6 sm:gap-5 md:gap-4 grid-cols-1 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-8 sm:pt-7 md:pt-6 p-6 sm:p-5">
            <div className="flex items-center justify-between gap-4 sm:gap-3">
              <div>
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Active Plans</p>
                <p className="text-3xl sm:text-2xl md:text-2xl font-bold mt-2 sm:mt-1">
                  {paymentPlans.filter((p) => p.status === "active").length}
                </p>
              </div>
              <CalendarTodayIcon className="h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-8 sm:pt-7 md:pt-6 p-6 sm:p-5">
            <div className="flex items-center justify-between gap-4 sm:gap-3">
              <div>
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Total Expected</p>
                <p className="text-3xl sm:text-2xl md:text-2xl font-bold mt-2 sm:mt-1">
                  KES {paymentPlans.reduce((sum, p) => sum + p.totalAmount, 0).toLocaleString()}
                </p>
              </div>
              <CreditCardIcon className="h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-8 sm:pt-7 md:pt-6 p-6 sm:p-5">
            <div className="flex items-center justify-between gap-4 sm:gap-3">
              <div>
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Total Collected</p>
                <p className="text-3xl sm:text-2xl md:text-2xl font-bold mt-2 sm:mt-1">
                  KES {paymentPlans.reduce((sum, p) => sum + p.paidAmount, 0).toLocaleString()}
                </p>
              </div>
              <CheckCircleIcon className="h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 text-success" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payment Plans List */}
      <Card>
        <CardHeader>
          <CardTitle>All Payment Plans</CardTitle>
          <CardDescription>View and manage student payment plans</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {paymentPlans.map((plan) => (
              <div key={plan.id} className="border rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">{plan.studentName}</h3>
                    <p className="text-sm text-muted-foreground">
                      {plan.admissionNumber} • {plan.installments.length} installments
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Progress</p>
                    <p className="text-lg font-bold">
                      {Math.round((plan.paidAmount / plan.totalAmount) * 100)}%
                    </p>
                    <p className="text-xs text-muted-foreground">
                      KES {plan.paidAmount.toLocaleString()} / {plan.totalAmount.toLocaleString()}
                    </p>
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Installment</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Paid Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {plan.installments.map((installment, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium">Installment {index + 1}</TableCell>
                        <TableCell>KES {installment.amount.toLocaleString()}</TableCell>
                        <TableCell>{installment.dueDate}</TableCell>
                        <TableCell>{installment.paidDate || "-"}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(installment.status)}
                            <Badge variant={getStatusColor(installment.status)}>
                              {installment.status}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          {installment.status === "pending" && (
                            <Button size="sm" variant="outline">
                              Record Payment
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <CreatePaymentPlanDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  );
}
