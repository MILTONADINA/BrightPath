import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import LabelIcon from "@mui/icons-material/Label";
import PercentIcon from "@mui/icons-material/Percent";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useState } from "react";

const DISCOUNTS = [
  {
    id: "1",
    code: "ANNUAL20",
    type: "percentage",
    value: 20,
    description: "20% off annual subscriptions",
    validFrom: "2025-01-01",
    validTo: "2025-12-31",
    usageLimit: 100,
    usageCount: 23,
    status: "active",
  },
  {
    id: "2",
    code: "NEWSCHOOL",
    type: "fixed",
    value: 5000,
    description: "KES 5000 off first invoice",
    validFrom: "2025-01-01",
    validTo: null,
    usageLimit: null,
    usageCount: 12,
    status: "active",
  },
];

export function DiscountManagementCard() {
  const [discounts] = useState(DISCOUNTS);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Discount Codes</CardTitle>
            <CardDescription>Manage promotional and discount codes</CardDescription>
          </div>
          <Button>
            <AddIcon className="mr-2 h-4 w-4" />
            Create Discount
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Usage</TableHead>
                <TableHead>Valid Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {discounts.map((discount) => (
                <TableRow key={discount.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <LabelIcon className="h-4 w-4 text-muted-foreground" />
                      <span className="font-mono font-medium">{discount.code}</span>
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {discount.description}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {discount.type === "percentage" ? (
                        <PercentIcon className="h-4 w-4" />
                      ) : (
                        <span>KES</span>
                      )}
                      <span className="capitalize">{discount.type}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">
                    {discount.type === "percentage" 
                      ? `${discount.value}%` 
                      : `KES ${discount.value.toLocaleString()}`}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {discount.usageCount} / {discount.usageLimit || "∞"}
                    </div>
                    {discount.usageLimit && (
                      <div className="w-full bg-muted rounded-full h-1.5 mt-1">
                        <div
                          className="bg-primary h-1.5 rounded-full"
                          style={{
                            width: `${(discount.usageCount / discount.usageLimit) * 100}%`,
                          }}
                        />
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-sm">
                      <CalendarTodayIcon className="h-3 w-3" />
                      <span>
                        {new Date(discount.validFrom).toLocaleDateString()}
                        {discount.validTo && ` - ${new Date(discount.validTo).toLocaleDateString()}`}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={discount.status === "active" ? "default" : "secondary"}>
                      {discount.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm">Edit</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
