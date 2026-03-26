import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import LabelIcon from "@mui/icons-material/Label";
import PercentIcon from "@mui/icons-material/Percent";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useState } from "react";
import { Box } from "@mui/material";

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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Discount Codes</CardTitle>
            <CardDescription>Manage promotional and discount codes</CardDescription>
          </div>
          <Button>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Create Discount
          </Button>
        </Box>
      </CardHeader>

      <CardContent>
        <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Usage</TableHead>
                <TableHead>Valid Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {discounts.map((discount) => (
                <TableRow key={discount.id}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <LabelIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box component="span" sx={{ fontFamily: 'monospace', fontWeight: 500 }}>{discount.code}</Box>
                    </Box>
                    <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                      {discount.description}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      {discount.type === "percentage" ? (
                        <PercentIcon sx={{ height: 16, width: 16 }} />
                      ) : (
                        <span>KES</span>
                      )}
                      <Box component="span" sx={{ textTransform: 'capitalize' }}>{discount.type}</Box>
                    </Box>
                  </TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>
                    {discount.type === "percentage" 
                      ? `${discount.value}%` 
                      : `KES ${discount.value.toLocaleString()}`}
                  </TableCell>
                  <TableCell>
                    <Box sx={{ fontSize: '0.875rem' }}>
                      {discount.usageCount} / {discount.usageLimit || "∞"}
                    </Box>
                    {discount.usageLimit && (
                      <Box sx={{ height: 6, width: '100%', bgcolor: 'grey.100', borderRadius: '50%', mt: 0.5 }}>
                        <Box
                          sx={{ height: 6, bgcolor: 'primary.main', borderRadius: '50%' }}
                          style={{
                            width: `${(discount.usageCount / discount.usageLimit) * 100}%`,
                          }}
                        />
                      </Box>
                    )}
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem' }}>
                      <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                      <span>
                        {new Date(discount.validFrom).toLocaleDateString()}
                        {discount.validTo && ` - ${new Date(discount.validTo).toLocaleDateString()}`}
                      </span>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Badge variant={discount.status === "active" ? "default" : "secondary"}>
                      {discount.status}
                    </Badge>
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Button variant="ghost" size="sm">Edit</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </CardContent>
    </Card>
  );
}
