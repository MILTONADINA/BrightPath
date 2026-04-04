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

const getStatusColor = (status: string) => {
  switch (status) {
    case "available": return "bg-green-100 text-green-800";
    case "in_use": return "bg-blue-100 text-blue-800";
    case "maintenance": return "bg-yellow-100 text-yellow-800";
    case "repair": return "bg-red-100 text-red-800";
    default: return "bg-gray-100 text-gray-800";
  }
};

const getConditionColor = (condition: string) => {
  switch (condition) {
    case "excellent": return "text-green-600";
    case "good": return "text-blue-600";
    case "fair": return "text-yellow-600";
    case "poor": return "text-orange-600";
    case "non_functional": return "text-red-600";
    default: return "text-gray-600";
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
              <SearchIcon className="top-2.5" sx={{ position: 'absolute', left: 8, height: 16, width: 16, color: 'text.secondary' }} />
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
                  <tr key={item.id} className="hover:bg-muted/50" sx={{ borderBottom: 1, borderColor: 'divider' }}>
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
                      <Badge className={getStatusColor(item.status)}>
                        {item.status?.replace("_", " ")}
                      </Badge>
                    </td>
                    <td sx={{ py: 1.5, px: 2 }}>
                      <span className={`font-medium ${getConditionColor(item.condition)}`}>
                        {item.condition}
                      </span>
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
                          <span className="sr-only">Log maintenance</span>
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
