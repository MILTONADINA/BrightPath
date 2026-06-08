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

const getStatusColor = (status: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
  switch (status) {
    case "available": return "success";
    case "in_use": return "secondary";
    case "maintenance": return "warning";
    case "repair": return "destructive";
    default: return "outline";
  }
};

const getConditionColor = (condition: string) => {
  switch (condition) {
    case "excellent": return "success.main";
    case "good": return "info.main";
    case "fair": return "warning.main";
    case "poor": return "warning.dark";
    case "non_functional": return "error.main";
    default: return "text.secondary";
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
        ) : equipment && equipment.length > 0 ? (
          <Box sx={{ overflowX: 'auto' }}>
            <table sx={{ width: '100%' }}>
              <thead>
                <tr sx={{ borderBottom: 1, borderColor: 'divider' }}>
                  <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Equipment</th>
                  <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Code</th>
                  <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Category</th>
                  <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Status</th>
                  <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Condition</th>
                  <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Location</th>
                  <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {equipment.map((item: Equipment) => (
                  <tr key={item.id} sx={{ borderBottom: 1, borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }}>
                    {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- td element, not a control */}
                    <td sx={{ py: 1.5, px: 2 }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{item.name}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {item.brand} {item.model}
                        </Box>
                      </div>
                    </td>
                    <td sx={{ py: 1.5, px: 2 }}>{item.equipment_code}</td>
                    <td sx={{ py: 1.5, px: 2 }}>{item.category}</td>
                    <td sx={{ py: 1.5, px: 2 }}>
                      <Badge variant={getStatusColor(item.status)}>
                        {item.status?.replace("_", " ")}
                      </Badge>
                    </td>
                    <td sx={{ py: 1.5, px: 2 }}>
                      <Box component="span" sx={{ fontWeight: 500, color: getConditionColor(item.condition) }}>
                        {item.condition}
                      </Box>
                    </td>
                    <td sx={{ py: 1.5, px: 2 }}>{item.location}</td>
                    <td sx={{ py: 1.5, px: 2 }}>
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <InventoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
            <p>No equipment found</p>
            <Button variant="link">Add your first equipment</Button>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
