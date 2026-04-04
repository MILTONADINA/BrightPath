/**
 * Trade List - Trade Table
 */

import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trade } from "@/lib/api/tvet";

interface TradeTableProps {
  trades: Trade[];
  onEdit: (trade: Trade) => void;
  onDelete: (id: string) => void;
}

export function TradeTable({ trades, onEdit, onDelete }: TradeTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Code</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>Status</TableHead>
          <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {trades.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5} sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
              No trades found. Create one to get started.
            </TableCell>
          </TableRow>
        ) : (
          trades.map((trade: Trade) => (
            <TableRow key={trade.id}>
              <TableCell sx={{ fontWeight: 500 }}>{trade.code}</TableCell>
              <TableCell>{trade.name}</TableCell>
              <TableCell>{trade.trade_category || "-"}</TableCell>
              <TableCell>
                <Badge variant={trade.is_active ? "default" : "secondary"}>
                  {trade.is_active ? "Active" : "Inactive"}
                </Badge>
              </TableCell>
              <TableCell sx={{ textAlign: 'right' }}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit(trade)}
                  aria-label={`Edit ${trade.name}`}
                >
                  <EditIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(trade.id)}
                  aria-label={`Delete ${trade.name}`}
                >
                  <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                </Button>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}
