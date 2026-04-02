import PersonAddIcon from "@mui/icons-material/PersonAdd";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Box from "@mui/material/Box";
import type { TransportRoute } from "./hooks/useTransportManagement";

interface TransportRoutesListProps {
  routes: TransportRoute[] | undefined;
  isLoading: boolean;
  stats: { totalRoutes?: number; totalStops?: number; totalStudents?: number; monthlyRevenue?: number } | undefined;
  onViewStops: (routeId: string) => void;
  onAssignStudents: (routeId: string) => void;
  onEditRoute: (route: TransportRoute) => void;
  onDeleteRoute: (routeId: string) => void;
  onToggleActive: (routeId: string, currentStatus: boolean) => void;
}

export function TransportRoutesList({
  routes,
  isLoading,
  stats,
  onViewStops,
  onAssignStudents,
  onEditRoute,
  onDeleteRoute,
  onToggleActive,
}: TransportRoutesListProps) {
  return (
    <>
      {/* Stats Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Routes</CardTitle>
            <Bus sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalRoutes || 0}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Stops</CardTitle>
            <MapPin sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalStops || 0}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              Students Using
            </CardTitle>
            <Users sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {stats?.totalStudents || 0}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              Monthly Revenue
            </CardTitle>
            <DollarSign sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              KES {((stats?.monthlyRevenue || 0) / 1000).toFixed(0)}K
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Routes Table */}
      <Card>
        <CardHeader>
          <CardTitle>Routes</CardTitle>
          <CardDescription>Manage all transport routes</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              Loading routes...
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Route Name</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Driver</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {routes?.map((route) => (
                  <TableRow key={route.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{route.name}</TableCell>
                    <TableCell>{route.vehicle_number || "-"}</TableCell>
                    <TableCell>
                      {route.driver_name && (
                        <div>
                          <div>{route.driver_name}</div>
                          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {route.driver_phone}
                          </Box>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>{route.capacity}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          route.current_passengers >= route.capacity
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {route.current_passengers}/{route.capacity}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      KES {route.monthly_fee?.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={route.is_active}
                        onCheckedChange={() =>
                          onToggleActive(route.id, route.is_active)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onViewStops(route.id)}
                          title="View stops"
                        >
                          <Eye sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onAssignStudents(route.id)}
                          title="Assign students"
                        >
                          <PersonAddIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onEditRoute(route)}
                          title="Edit route"
                        >
                          <Pencil sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onDeleteRoute(route.id)}
                          title="Delete route"
                        >
                          <Trash2 sx={{ height: 16, width: 16, color: 'error.main' }} />
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
                {routes?.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}
                    >
                      No routes found. Create your first route to get started.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
