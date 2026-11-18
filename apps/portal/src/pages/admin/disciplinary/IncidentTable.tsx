import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/VisibilityOutlined";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { formatDbDate } from '@/lib/db-calendar-date';
import Box from "@mui/material/Box";
import { SEVERITY_LEVELS, INCIDENT_STATUSES, type Incident } from './disciplinaryConstants';

interface IncidentTableProps {
  incidents: Incident[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  severityFilter: string;
  onSeverityFilterChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  onCreateClick: () => void;
  onEditClick: (incident: Incident) => void;
  onViewClick: (incidentId: string) => void;
}

function getSeverityBadge(severity: string | undefined) {
  const level = SEVERITY_LEVELS.find((s) => s.value === severity);
  if (!level) return <Badge variant="secondary">{severity}</Badge>;
  return (
    <Badge className={`${level.color} text-white`}>
      {level.label}
    </Badge>
  );
}

function getStatusBadge(status: string) {
  const statusInfo = INCIDENT_STATUSES.find((s) => s.value === status);
  const variants: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
    reported: 'destructive',
    investigating: 'default',
    resolved: 'secondary',
    closed: 'outline',
  };
  return (
    <Badge variant={variants[status] || 'secondary'}>
      {statusInfo?.label || status}
    </Badge>
  );
}

export function IncidentTable({
  incidents,
  isLoading,
  searchQuery,
  onSearchChange,
  severityFilter,
  onSeverityFilterChange,
  statusFilter,
  onStatusFilterChange,
  onCreateClick,
  onEditClick,
  onViewClick,
}: IncidentTableProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: 'space-between', gap: 2 }}>
          <div>
            <CardTitle>Behavior Incidents</CardTitle>
            <CardDescription>
              Track and manage student behavior incidents
            </CardDescription>
          </div>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search incidents..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                sx={{ pl: 4.5, width: { sm: 256 } }}
              />
            </Box>
            <Select value={severityFilter || "all"} onValueChange={(value) => onSeverityFilterChange(value === "all" ? "" : value)}>
              <SelectTrigger sx={{ width: '140px' }}>
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {SEVERITY_LEVELS.map((level) => (
                  <SelectItem key={level.value} value={level.value}>
                    {level.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter || "all"} onValueChange={(value) => onStatusFilterChange(value === "all" ? "" : value)}>
              <SelectTrigger sx={{ width: '140px' }}>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {INCIDENT_STATUSES.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <LoadingSpinner />
        ) : incidents.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <WarningIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No incidents found</Box>
            <Box component="p" sx={{ mb: 2 }}>
              {searchQuery || severityFilter || statusFilter
                ? 'Try adjusting your filters'
                : 'No behavior incidents have been reported yet'}
            </Box>
            {!searchQuery && !severityFilter && !statusFilter && (
              <Button variant="outline" onClick={onCreateClick}>
                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Report First Incident
              </Button>
            )}
          </Box>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {incidents.map((incident) => (
                <TableRow key={incident.id}>
                  <TableCell>
                    {formatDbDate(incident.incident_date, 'MMM dd, yyyy')}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>
                    {incident.students
                      ? `${incident.students.first_name} ${incident.students.last_name}`
                      : '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{incident.category}</Badge>
                  </TableCell>
                  <TableCell>{getSeverityBadge(incident.severity)}</TableCell>
                  <TableCell>{getStatusBadge(incident.status)}</TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="More actions">
                          <MoreVertIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => onViewClick(incident.id)}
                        >
                          <VisibilityIcon sx={{ height: 16, width: 16, mr: 1 }} />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onEditClick(incident)}>
                          <EditIcon sx={{ height: 16, width: 16, mr: 1 }} />
                          Edit Incident
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
