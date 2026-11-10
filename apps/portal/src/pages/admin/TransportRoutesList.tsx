import PersonAddIcon from "@mui/icons-material/PersonAdd";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import PeopleIcon from "@mui/icons-material/People";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import VisibilityIcon from "@mui/icons-material/Visibility";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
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
import {
  formatFeeAggregate,
  resolveNamedFeeCurrency,
} from "@/lib/fee-currency";
import type { TransportRoute } from "./hooks/useTransportManagement";

interface TransportRoutesListProps {
  routes: TransportRoute[] | undefined;
  isLoading: boolean;
  // `currency` is the tenant's own ISO code (tenants.currency is VARCHAR(3)
  // DEFAULT 'KES' per ROW) returned by GET /transport/stats. It is optional only
  // so an in-flight/failed stats query can still render the table.
  stats: { totalRoutes?: number; totalStops?: number; totalStudents?: number; monthlyRevenue?: string; currency?: string | null } | undefined;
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
  const moneyCurrency = resolveNamedFeeCurrency(stats?.currency);

  return (
    <>
      {/* Stats Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Routes</CardTitle>
            <DirectionsBusIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalRoutes || 0}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Stops</CardTitle>
            <LocationOnIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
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
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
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
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            {/* Was `KES {((stats?.monthlyRevenue || 0) / 1000).toFixed(0)}K`.
                Two defects in one line: /transport/stats never returned
                `monthlyRevenue`, so `undefined || 0` printed a constant "KES 0K"
                beside a populated routes table; and the currency was hardcoded,
                mislabelling every non-Kenyan tenant. The backend now measures the
                figure and reports the tenant's own currency. An absent value is
                an em dash — "not measured" must never render as "zero". */}
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {stats?.monthlyRevenue == null
                ? '—'
                : formatFeeAggregate(stats.monthlyRevenue, moneyCurrency)}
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
                    <TableCell sx={{ fontWeight: 500 }}>{route.route_name}</TableCell>
                    <TableCell>{route.vehicle_registration || "-"}</TableCell>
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
                          route.current_passengers != null && route.capacity != null &&
                          route.current_passengers >= route.capacity
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {route.current_passengers ?? '—'}/{route.capacity ?? '—'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {/* Was a hardcoded "KES " prefix on every row. monthly_fee
                          is @db.Decimal(10,2), so keep its exact wire string
                          intact through the formatting boundary. */}
                      {route.monthly_fee == null
                        ? '—'
                        : formatFeeAggregate(route.monthly_fee, moneyCurrency)}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={route.is_active}
                        onCheckedChange={() =>
                          onToggleActive(route.id, route.is_active ?? false)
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
                          <VisibilityIcon sx={{ height: 16, width: 16 }} />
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
                          <EditIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onDeleteRoute(route.id)}
                          title="Delete route"
                        >
                          <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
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
