/**
 * Fee Structure Management
 * Configure school fee structures and pricing
 */

import { useState } from "react";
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
import { useFeeStructures, type FeeStructure, type CreateFeeStructureInput } from "@/hooks/useFees";
import { useTranslation } from "react-i18next";

const categoryColors: Record<string, string> = {
  tuition: "bg-blue-100 text-blue-800",
  boarding: "bg-green-100 text-green-800",
  transport: "bg-orange-100 text-orange-800",
  activity: "bg-purple-100 text-purple-800",
  exam: "bg-red-100 text-red-800",
  uniform: "bg-yellow-100 text-yellow-800",
  books: "bg-indigo-100 text-indigo-800",
  lunch: "bg-pink-100 text-pink-800",
  miscellaneous: "bg-gray-100 text-gray-800",
};

const frequencyLabels: Record<string, string> = {
  one_time: "One Time",
  per_term: "Per Term",
  per_semester: "Per Semester",
  annual: "Annual",
  monthly: "Monthly",
};

export default function FeeStructureManagement() {
  const { t } = useTranslation('pages');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newFee, setNewFee] = useState<CreateFeeStructureInput>({
    name: "",
    amount: 0,
    category: "tuition",
    frequency: "per_term",
    is_active: true,
  });

  const { feeStructures, isLoading, createFeeStructure, isCreating, error } = useFeeStructures();

  const handleCreate = () => {
    createFeeStructure(newFee, {
      onSuccess: () => {
        setShowCreateDialog(false);
        setNewFee({
          name: "",
          amount: 0,
          category: "tuition",
          frequency: "per_term",
          is_active: true,
        });
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const activeFees = feeStructures?.filter((f) => f.is_active) || [];
  const totalFees = activeFees.reduce((sum, f) => sum + f.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Fee Structure"
          description="Configure school fees and pricing"
        />
        <Button onClick={() => setShowCreateDialog(true)}>
          <AddIcon className="h-4 w-4 mr-2" />
          Add Fee
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Fee Items</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{feeStructures?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Fees</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{activeFees.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Amount</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              KES {totalFees.toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>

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
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {feeStructures.map((fee: FeeStructure) => (
                  <TableRow key={fee.id}>
                    <TableCell className="font-medium">{fee.name}</TableCell>
                    <TableCell>
                      <Badge className={categoryColors[fee.category] || ""}>
                        {fee.category}
                      </Badge>
                    </TableCell>
                    <TableCell>KES {fee.amount.toLocaleString()}</TableCell>
                    <TableCell>{frequencyLabels[fee.frequency] || fee.frequency}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={fee.is_active ? "default" : "secondary"}>
                        {fee.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <AttachMoneyIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No fee items configured</p>
              <p className="text-sm mt-2">Add fee items to build your fee structure</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Fee Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Fee Name</Label>
              <Input
                id="name"
                value={newFee.name}
                onChange={(e) => setNewFee({ ...newFee, name: e.target.value })}
                placeholder="e.g., Tuition Fee"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount">Amount (KES)</Label>
              <Input
                id="amount"
                type="number"
                value={newFee.amount}
                onChange={(e) => setNewFee({ ...newFee, amount: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select
                  value={newFee.category}
                  onValueChange={(value) => setNewFee({ ...newFee, category: value as CreateFeeStructureInput["category"] })}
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
              </div>
              <div className="space-y-2">
                <Label htmlFor="frequency">Frequency</Label>
                <Select
                  value={newFee.frequency}
                  onValueChange={(value) => setNewFee({ ...newFee, frequency: value as CreateFeeStructureInput["frequency"] })}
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
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={!newFee.name || isCreating}>
              {isCreating ? "Adding..." : "Add Fee"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
