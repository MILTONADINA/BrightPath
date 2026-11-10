/**
 * Workshop Dashboard - Equipment Inventory Tab
 */

import BuildIcon from "@mui/icons-material/Build";
import InventoryIcon from "@mui/icons-material/Inventory";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { Equipment } from "@/hooks/useTvet";
import Box from "@mui/material/Box";
import { visuallyHidden } from "@mui/utils";
import { TableCell } from "@mui/material";

const getStatusColor = (status: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
  switch (status) {
    case "available": return "success";
    case "in_use": return "secondary";
    case "maintenance": return "warning";
    case "repair": return "destructive";
    default: return "outline";
  }
};

interface EquipmentTabProps {
  equipment: Equipment[] | undefined;
  equipmentLoading: boolean;
  searchTerm: string;
  onSearchTermChange: (term: string) => void;
  onLogMaintenance: (item: Equipment) => void;
}

export function EquipmentTab({ equipment, equipmentLoading, searchTerm, onSearchTermChange, onLogMaintenance }: EquipmentTabProps) {
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
  const filteredEquipment = (equipment ?? []).filter((item) =>
    normalizedSearch.length === 0 ||
    [item.name, item.asset_code, item.status].some((value) =>
      value?.toLocaleLowerCase().includes(normalizedSearch),
    ),
  );
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <CardTitle>Equipment Inventory</CardTitle>
            <CardDescription>Manage workshop tools and machinery</CardDescription>
          </div>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 8, top: 10, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search equipment..."
                value={searchTerm}
                onChange={(e) => onSearchTermChange(e.target.value)}
                sx={{ pl: 4, width: 256 }}
              />
            </Box>
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        {equipmentLoading ? (
          <p>Loading equipment...</p>
        ) : filteredEquipment.length > 0 ? (
          <Box sx={{ overflowX: 'auto' }}>
            <Box component="table" sx={{ width: '100%' }}>
              <thead>
                <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Equipment</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Code</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Status</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Actions</TableCell>
                </Box>
              </thead>
              <tbody>
                {filteredEquipment.map((item: Equipment) => (
                  <Box component="tr" key={item.id} sx={{ borderBottom: 1, borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }}>
                    <TableCell sx={{ py: 1.5, px: 2 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>{item.name}</Box>
                    </TableCell>
                    <TableCell sx={{ py: 1.5, px: 2 }}>{item.asset_code}</TableCell>
                    <TableCell sx={{ py: 1.5, px: 2 }}>
                      <Badge variant={getStatusColor(item.status)}>
                        {item.status?.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ py: 1.5, px: 2 }}>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Log maintenance for ${item.name}`}
                          onClick={() => onLogMaintenance(item)}
                        >
                          <BuildIcon sx={{ height: 16, width: 16 }} />
                          <Box component="span" sx={visuallyHidden}>Log maintenance</Box>
                        </Button>
                      </Box>
                    </TableCell>
                  </Box>
                ))}
              </tbody>
            </Box>
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <InventoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
            <p>No equipment found</p>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
