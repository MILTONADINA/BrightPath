import { useState } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreateBehaviorRecordDialog } from "./BehaviorRecordDialog";
import { useQuery } from "@tanstack/react-query";
import { fetchBehaviorIncidents, type BehaviorIncident } from "@/lib/api/behavior";
import { useAuth } from "@/contexts/AuthContext";
import { formatDbDate } from "@/lib/db-calendar-date";
import { ErrorState } from "@/components/shared/ErrorState";

export function BehaviorTrackingTab() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const { profile } = useAuth();

  const { data: records = [], isLoading, error, refetch } = useQuery({
    queryKey: ["behavior-incidents", profile?.tenant_id],
    queryFn: () => fetchBehaviorIncidents({}),
    enabled: !!profile?.tenant_id
  });

  const behaviorSummary = {
    totalRecords: records.length,
    minorCount: records.filter((r: BehaviorIncident) => r.severity === "minor").length,
    moderateCount: records.filter((r: BehaviorIncident) => r.severity === "moderate").length,
    majorCount: records.filter((r: BehaviorIncident) => r.severity === "major").length,
    severeCount: records.filter((r: BehaviorIncident) => r.severity === "severe").length,
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "minor": return "secondary";
      case "moderate": return "default";
      case "major": return "destructive";
      case "severe": return "destructive";
      default: return "outline";
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "minor": return <EmojiEventsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
      case "moderate": return <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      case "major": return <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      case "severe": return <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default: return null;
    }
  };

  if (isLoading) {
    return <Box sx={{ p: 4, textAlign: 'center' }}>Loading behavior records...</Box>;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Behavior records unavailable"
        retry={() => void refetch()}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h2" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Behavior Tracking</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
            Monitor and record student behavior and conduct
          </Box>
        </Box>
        <Button onClick={() => setCreateDialogOpen(true)} sx={{ minHeight: { sm: '40px' } }}>
          <AddIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: 1 }} />
          Record Behavior
        </Button>
      </Box>

      {/* Summary Cards */}
      <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { md: 'repeat(5, 1fr)' } }}>
        <Card>
          <CardContent sx={{ pt: { sm: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Total Records</Box>
                <Box component="p" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, mt: 0.5 }}>{behaviorSummary.totalRecords}</Box>
              </Box>
              <TrendingUpIcon sx={{ height: { sm: 40 }, width: { sm: 40 }, color: 'primary.main' }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { sm: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Minor</Box>
                <Box component="p" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, mt: 0.5 }}>
                  {behaviorSummary.minorCount}
                </Box>
              </Box>
              <CheckCircleIcon sx={{ height: { sm: 40 }, width: { sm: 40 }, color: 'text.secondary' }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { sm: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Moderate</Box>
                <Box component="p" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, mt: 0.5 }}>
                  {behaviorSummary.moderateCount}
                </Box>
              </Box>
              <WarningIcon sx={{ height: { sm: 40 }, width: { sm: 40 }, color: 'warning.main' }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { sm: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Major</Box>
                <Box component="p" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, mt: 0.5 }}>{behaviorSummary.majorCount}</Box>
              </Box>
              <WarningIcon sx={{ height: { sm: 40 }, width: { sm: 40 }, color: 'error.main' }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { sm: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Severe</Box>
                <Box component="p" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, color: 'error.main', mt: 0.5 }}>
                  {behaviorSummary.severeCount}
                </Box>
              </Box>
              <WarningIcon sx={{ height: { sm: 40 }, width: { sm: 40 }, color: 'error.main' }} />
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Recent Records */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: { sm: '1.5rem' } }}>Recent Behavior Records</CardTitle>
          <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>Latest recorded student behavior incidents</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Points</TableHead>
                <TableHead>Recorded By</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((record: BehaviorIncident) => (
                <TableRow key={record.id}>
                  <TableCell>
                    <Box>
                      <Box component="p" sx={{ fontWeight: 500 }}>
                        {[record.students?.first_name, record.students?.last_name]
                          .filter(Boolean)
                          .join(" ") || "Student name unavailable"}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {record.students?.admission_number || "Admission number unavailable"}
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {getSeverityIcon(record.severity)}
                      <Badge variant={getSeverityColor(record.severity)}>{record.severity}</Badge>
                    </Box>
                  </TableCell>
                  <TableCell>{record.incident_type}</TableCell>
                  <TableCell sx={{ maxWidth: 'xs' }}>
                    <Box component="p" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{record.description}</Box>
                  </TableCell>
                  <TableCell>
                     <Box component="span" sx={{ color: 'text.secondary' }}>-</Box>
                  </TableCell>
                  <TableCell>
                    {[record.users?.first_name, record.users?.last_name]
                      .filter(Boolean)
                      .join(" ") || "Reporter name unavailable"}
                  </TableCell>
                  <TableCell>{formatDbDate(record.incident_date, "P")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CreateBehaviorRecordDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </Box>
  );
}
