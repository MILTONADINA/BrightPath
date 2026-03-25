/**
 * Conflict Resolution Dialog
 * Handles conflicts when syncing offline attendance data
 * Includes side-by-side comparison and intelligent merge logic
 */

import Box from "@mui/material/Box";
import { useState, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import RefreshIcon from "@mui/icons-material/Refresh";
import UploadIcon from "@mui/icons-material/Upload";
import {
  ATTENDANCE_STATUSES,
  ATTENDANCE_STATUS_VALUES,
  AttendanceStatus,
} from "@/lib/constants/attendance";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

interface AttendanceRecord {
  student_id: string;
  student_name?: string;
  status: AttendanceStatus;
  remarks?: string | null;
}

interface ConflictResolutionDialogProps {
  open: boolean;
  onClose: () => void;
  onResolve: (
    resolution: "keep-mine" | "keep-server" | "merge",
    mergedData?: AttendanceRecord[]
  ) => void;
  conflictData: {
    local: AttendanceRecord[];
    server: AttendanceRecord[];
    description: string;
    sessionInfo?: {
      class_name?: string;
      date?: string;
      period?: string;
    };
  } | null;
}

/**
 * Intelligent merge logic for attendance records
 * Combines local and server data, prioritizing more recent information
 */
function mergeAttendanceRecords(
  local: AttendanceRecord[],
  server: AttendanceRecord[]
): AttendanceRecord[] {
  const merged: AttendanceRecord[] = [];
  const studentMap = new Map<string, AttendanceRecord>();

  // First, add all server records (baseline)
  server.forEach((record) => {
    studentMap.set(record.student_id, { ...record });
  });

  // Then, merge local records (offline changes take precedence for students that exist in both)
  local.forEach((localRecord) => {
    const existing = studentMap.get(localRecord.student_id);
    if (existing) {
      // Conflict: both have this student
      // Prefer local (offline) changes as they're more recent
      studentMap.set(localRecord.student_id, {
        ...localRecord,
        // Keep server remarks if local has none
        remarks: localRecord.remarks || existing.remarks,
      });
    } else {
      // New student in local (added offline)
      studentMap.set(localRecord.student_id, localRecord);
    }
  });

  return Array.from(studentMap.values());
}

/**
 * Compare two attendance records and return differences
 */
function compareRecords(
  local: AttendanceRecord,
  server: AttendanceRecord
): { field: string; local: string; server: string }[] {
  const differences: { field: string; local: string; server: string }[] = [];

  if (local.status !== server.status) {
    differences.push({
      field: "Status",
      local: local.status,
      server: server.status,
    });
  }

  if (local.remarks !== server.remarks) {
    differences.push({
      field: "Remarks",
      local: local.remarks || "(none)",
      server: server.remarks || "(none)",
    });
  }

  return differences;
}

export function ConflictResolutionDialog({
  open,
  onClose,
  onResolve,
  conflictData,
}: ConflictResolutionDialogProps) {
  const [selectedTab, setSelectedTab] = useState<"compare" | "preview">(
    "compare"
  );

  const localRecords = useMemo(() => {
    if (!conflictData) return [];
    return Array.isArray(conflictData.local)
      ? conflictData.local
      : [conflictData.local];
  }, [conflictData]);

  const serverRecords = useMemo(() => {
    if (!conflictData) return [];
    return Array.isArray(conflictData.server)
      ? conflictData.server
      : [conflictData.server];
  }, [conflictData]);

  const mergedRecords = useMemo(() => {
    if (
      !conflictData ||
      localRecords.length === 0 ||
      serverRecords.length === 0
    )
      return [];
    return mergeAttendanceRecords(localRecords, serverRecords);
  }, [conflictData, localRecords, serverRecords]);

  // Find conflicts (students present in both with different data)
  const conflicts = useMemo(() => {
    const conflictMap = new Map<
      string,
      {
        local: AttendanceRecord;
        server: AttendanceRecord;
        differences: ReturnType<typeof compareRecords>;
      }
    >();

    localRecords.forEach((local) => {
      const server = serverRecords.find(
        (s) => s.student_id === local.student_id
      );
      if (server) {
        const differences = compareRecords(local, server);
        if (differences.length > 0) {
          conflictMap.set(local.student_id, { local, server, differences });
        }
      }
    });

    return Array.from(conflictMap.values());
  }, [localRecords, serverRecords]);

  if (!conflictData) return null;

  const handleMerge = () => {
    onResolve("merge", mergedRecords);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case ATTENDANCE_STATUS_VALUES.PRESENT:
        return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case ATTENDANCE_STATUS_VALUES.ABSENT:
        return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      case ATTENDANCE_STATUS_VALUES.LATE:
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      default:
        return null;
    }
  };

  const getStatusBadge = (status: string) => {
    return (
      <Badge
        variant={
          status === ATTENDANCE_STATUS_VALUES.PRESENT
            ? "default"
            : status === ATTENDANCE_STATUS_VALUES.ABSENT
            ? "destructive"
            : status === ATTENDANCE_STATUS_VALUES.LATE
            ? "secondary"
            : "outline"
        }
        sx={{ fontSize: '0.75rem' }}
      >
        {status.toUpperCase()}
      </Badge>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent sx={{ maxWidth: { sm: '800px' }, maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ErrorIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
            Data Conflict Detected
          </DialogTitle>
          <DialogDescription>
            {conflictData.description}
            {conflictData.sessionInfo && (
              <Box component="span" sx={{ display: 'block', mt: 0.5, fontSize: '0.75rem' }}>
                {conflictData.sessionInfo.class_name} •{" "}
                {conflictData.sessionInfo.date}
                {conflictData.sessionInfo.period &&
                  ` • ${conflictData.sessionInfo.period}`}
              </Box>
            )}
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            We found {conflicts.length} conflicting record
            {conflicts.length !== 1 ? "s" : ""} where both your offline changes
            and server data have different values. Choose how to resolve this
            conflict.
          </AlertDescription>
        </Alert>

        <Tabs
          value={selectedTab}
          onValueChange={(v) => setSelectedTab(v as typeof selectedTab)}
          sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}
        >
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="compare">Compare Changes</TabsTrigger>
            <TabsTrigger value="preview">Preview Merge</TabsTrigger>
          </TabsList>

          <TabsContent value="compare" sx={{ flex: 1, minHeight: 0 }}>
            <ScrollArea sx={{ height: '400px', pr: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {conflicts.length > 0 ? (
                  conflicts.map((conflict, idx) => (
                    <Box key={idx} sx={{  display: 'flex', flexDirection: 'column', gap: 1.5, p: 2 ,  border: 1, borderColor: 'divider', borderRadius: 2  }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box component="h4" sx={{ fontWeight: 500 }}>
                          {conflict.local.student_name ||
                            `Student ${conflict.local.student_id.slice(0, 8)}`}
                        </Box>
                        <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                          {conflict.differences.length} difference
                          {conflict.differences.length !== 1 ? "s" : ""}
                        </Badge>
                      </Box>

                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                        {/* Local (Your Changes) */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Box sx={{  display: 'flex', alignItems: 'center', gap: 1 ,  fontSize: '0.875rem', fontWeight: 500, color: 'primary.main'  }}>
                            <UploadIcon sx={{ height: 16, width: 16 }} />
                            Your Offline Changes
                          </Box>
                          <Box sx={{  display: 'flex', flexDirection: 'column', gap: 1 ,  fontSize: '0.875rem'  }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              {getStatusIcon(conflict.local.status)}
                              {getStatusBadge(conflict.local.status)}
                            </Box>
                            {conflict.local.remarks && (
                              <Box component="p" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                                Remarks: {conflict.local.remarks}
                              </Box>
                            )}
                          </Box>
                        </Box>

                        {/* Server */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Box sx={{  display: 'flex', alignItems: 'center', gap: 1 ,  fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary'  }}>
                            <DownloadIcon sx={{ height: 16, width: 16 }} />
                            Server Data
                          </Box>
                          <Box sx={{  display: 'flex', flexDirection: 'column', gap: 1 ,  fontSize: '0.875rem'  }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              {getStatusIcon(conflict.server.status)}
                              {getStatusBadge(conflict.server.status)}
                            </Box>
                            {conflict.server.remarks && (
                              <Box component="p" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                                Remarks: {conflict.server.remarks}
                              </Box>
                            )}
                          </Box>
                        </Box>
                      </Box>

                      {/* Differences */}
                      {conflict.differences.length > 0 && (
                        <Box sx={{  pt: 1 ,  borderTop: 1, borderColor: 'divider'  }}>
                          <Box component="p" sx={{ fontSize: '0.75rem', fontWeight: 500, mb: 1 }}>
                            Differences:
                          </Box>
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                            {conflict.differences.map((diff, diffIdx) => (
                              <Box
                                key={diffIdx}
                                sx={{  display: 'flex', alignItems: 'center', gap: 1 ,  fontSize: '0.75rem'  }}
                              >
                                <Box component="span" sx={{ color: 'text.secondary' }}>
                                  {diff.field}:
                                </Box>
                                <Box component="span" sx={{ color: 'primary.main' }}>
                                  "{diff.local}"
                                </Box>
                                <Box component="span" sx={{ color: 'text.secondary' }}>→</Box>
                                <Box component="span" sx={{ color: 'text.secondary' }}>
                                  "{diff.server}"
                                </Box>
                              </Box>
                            ))}
                          </Box>
                        </Box>
                      )}
                    </Box>
                  ))
                ) : (
                  <Box sx={{  py: 4 ,  textAlign: 'center', color: 'text.secondary'  }}>
                    <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                    <p>No conflicts found. Records can be safely merged.</p>
                  </Box>
                )}
              </Box>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="preview" sx={{ flex: 1, minHeight: 0 }}>
            <ScrollArea sx={{ height: '400px', pr: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                  Preview of merged data ({mergedRecords.length} total records):
                </Box>
                {mergedRecords.map((record, idx) => {
                  const hasConflict = conflicts.some(
                    (c) => c.local.student_id === record.student_id
                  );
                  return (
                    <Box
                      key={idx}
                      sx={{
                        border: 1,
                        borderColor: hasConflict ? 'primary.main' : 'divider',
                        borderRadius: 1,
                        p: 1.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        ...(hasConflict && { bgcolor: 'primary.light', opacity: 0.95 }),
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        {getStatusIcon(record.status)}
                        <Box>
                          <Box component="p" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>
                            {record.student_name ||
                              `Student ${record.student_id.slice(0, 8)}`}
                          </Box>
                          {record.remarks && (
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              {record.remarks}
                            </Box>
                          )}
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {getStatusBadge(record.status)}
                        {hasConflict && (
                          <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                            Merged
                          </Badge>
                        )}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter sx={{ flexShrink: 0, gap: 1 }}>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="outline"
            onClick={() => onResolve("keep-server")}
            sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
          >
            <DownloadIcon sx={{ height: 16, width: 16 }} />
            Keep Server
          </Button>
          <Button
            variant="outline"
            onClick={() => onResolve("keep-mine")}
            sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
          >
            <UploadIcon sx={{ height: 16, width: 16 }} />
            Keep Mine
          </Button>
          <Button onClick={handleMerge} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <RefreshIcon sx={{ height: 16, width: 16 }} />
            Merge ({mergedRecords.length} records)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
