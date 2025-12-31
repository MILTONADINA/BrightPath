import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface FeeStatusProps {
  studentId: string;
}

export function FeeStatus({ studentId: _studentId }: FeeStatusProps) {
  // Mock data for demonstration
  const feeSummary = {
    totalFees: 150000,
    paidFees: 120000,
    pendingFees: 30000,
    paymentPercentage: 80,
  };

  const feeBreakdown = [
    {
      term: "Term 1 2024",
      amount: 50000,
      paid: 50000,
      status: "Paid",
      dueDate: "2024-01-15",
      paymentDate: "2024-01-10",
    },
    {
      term: "Term 2 2024",
      amount: 50000,
      paid: 40000,
      status: "Partial",
      dueDate: "2024-04-15",
      paymentDate: "2024-04-05",
    },
    {
      term: "Term 3 2024",
      amount: 50000,
      paid: 30000,
      status: "Pending",
      dueDate: "2024-07-15",
      paymentDate: null,
    },
  ];

  const recentPayments = [
    {
      date: "2024-04-05",
      amount: 20000,
      method: "M-Pesa",
      reference: "MP240405001",
      status: "Completed",
    },
    {
      date: "2024-03-15",
      amount: 30000,
      method: "Bank Transfer",
      reference: "BT240315001",
      status: "Completed",
    },
    {
      date: "2024-02-10",
      amount: 50000,
      method: "M-Pesa",
      reference: "MP240210001",
      status: "Completed",
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Paid":
        return "default";
      case "Partial":
        return "secondary";
      case "Pending":
        return "destructive";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "Paid":
        return <CheckCircleIcon className="h-4 w-4 text-green-500" />;
      case "Partial":
        return <ErrorIcon className="h-4 w-4 text-yellow-500" />;
      case "Pending":
        return <ErrorIcon className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Fee Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <CreditCardIcon className="h-4 w-4 text-primary" />
              <p className="text-sm text-muted-foreground">Total Fees</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">KES {feeSummary.totalFees.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Annual amount</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="h-4 w-4 text-success" />
              <p className="text-sm text-muted-foreground">Paid</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">KES {feeSummary.paidFees.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{feeSummary.paymentPercentage}% paid</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <ErrorIcon className="h-4 w-4 text-warning" />
              <p className="text-sm text-muted-foreground">Pending</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">KES {feeSummary.pendingFees.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Outstanding</p>
          </CardContent>
        </Card>
      </div>

      {/* Payment Progress */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex justify-between text-sm">
              <span>Overall Progress</span>
              <span>{feeSummary.paymentPercentage}%</span>
            </div>
            <Progress value={feeSummary.paymentPercentage} className="h-3" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>KES {feeSummary.paidFees.toLocaleString()} paid</span>
              <span>KES {feeSummary.totalFees.toLocaleString()} total</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fee Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Fee Breakdown by Term</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Term</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Payment Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {feeBreakdown.map((fee, index) => (
                <TableRow key={index}>
                  <TableCell className="font-medium">{fee.term}</TableCell>
                  <TableCell>KES {fee.amount.toLocaleString()}</TableCell>
                  <TableCell>KES {fee.paid.toLocaleString()}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(fee.status)}
                      <Badge variant={getStatusColor(fee.status)}>
                        {fee.status}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>{fee.dueDate}</TableCell>
                  <TableCell>{fee.paymentDate || "Not paid"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Payments</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentPayments.map((payment, index) => (
              <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                    <CheckCircleIcon className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium">KES {payment.amount.toLocaleString()}</p>
                    <p className="text-sm text-muted-foreground">
                      {payment.method} • {payment.reference}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">{payment.date}</p>
                  <Badge variant="default">{payment.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Button>
              <CreditCardIcon className="h-4 w-4 mr-2" />
              Make Payment
            </Button>
            <Button variant="outline">
              <DownloadIcon className="h-4 w-4 mr-2" />
              Download Statement
            </Button>
            <Button variant="outline">
              <DownloadIcon className="h-4 w-4 mr-2" />
              Download Receipt
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
