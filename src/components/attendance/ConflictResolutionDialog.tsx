/**
 * Conflict Resolution Dialog
 * Handles conflicts when syncing offline attendance data
 * Includes side-by-side comparison and intelligent merge logic
 */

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
import { cn } from "@/lib/utils";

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
        return <CheckCircleIcon className="h-4 w-4 text-success" />;
      case ATTENDANCE_STATUS_VALUES.ABSENT:
        return <CancelIcon className="h-4 w-4 text-destructive" />;
      case ATTENDANCE_STATUS_VALUES.LATE:
        return <AccessTimeIcon className="h-4 w-4 text-warning" />;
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
        className="text-xs"
      >
        {status.toUpperCase()}
      </Badge>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ErrorIcon className="h-5 w-5 text-warning" />
            Data Conflict Detected
          </DialogTitle>
          <DialogDescription>
            {conflictData.description}
            {conflictData.sessionInfo && (
              <span className="block mt-1 text-xs">
                {conflictData.sessionInfo.class_name} •{" "}
                {conflictData.sessionInfo.date}
                {conflictData.sessionInfo.period &&
                  ` • ${conflictData.sessionInfo.period}`}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <ErrorIcon className="h-4 w-4" />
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
          className="flex-1 flex flex-col min-h-0"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="compare">Compare Changes</TabsTrigger>
            <TabsTrigger value="preview">Preview Merge</TabsTrigger>
          </TabsList>

          <TabsContent value="compare" className="flex-1 min-h-0">
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-4">
                {conflicts.length > 0 ? (
                  conflicts.map((conflict, idx) => (
                    <div key={idx} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">
                          {conflict.local.student_name ||
                            `Student ${conflict.local.student_id.slice(0, 8)}`}
                        </h4>
                        <Badge variant="outline" className="text-xs">
                          {conflict.differences.length} difference
                          {conflict.differences.length !== 1 ? "s" : ""}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {/* Local (Your Changes) */}
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-sm font-medium text-primary">
                            <UploadIcon className="h-4 w-4" />
                            Your Offline Changes
                          </div>
                          <div className="space-y-2 text-sm">
                            <div className="flex items-center gap-2">
                              {getStatusIcon(conflict.local.status)}
                              {getStatusBadge(conflict.local.status)}
                            </div>
                            {conflict.local.remarks && (
                              <p className="text-muted-foreground text-xs">
                                Remarks: {conflict.local.remarks}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Server */}
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                            <DownloadIcon className="h-4 w-4" />
                            Server Data
                          </div>
                          <div className="space-y-2 text-sm">
                            <div className="flex items-center gap-2">
                              {getStatusIcon(conflict.server.status)}
                              {getStatusBadge(conflict.server.status)}
                            </div>
                            {conflict.server.remarks && (
                              <p className="text-muted-foreground text-xs">
                                Remarks: {conflict.server.remarks}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Differences */}
                      {conflict.differences.length > 0 && (
                        <div className="pt-2 border-t">
                          <p className="text-xs font-medium mb-2">
                            Differences:
                          </p>
                          <div className="space-y-1">
                            {conflict.differences.map((diff, diffIdx) => (
                              <div
                                key={diffIdx}
                                className="text-xs flex items-center gap-2"
                              >
                                <span className="text-muted-foreground">
                                  {diff.field}:
                                </span>
                                <span className="text-primary">
                                  "{diff.local}"
                                </span>
                                <span className="text-muted-foreground">→</span>
                                <span className="text-muted-foreground">
                                  "{diff.server}"
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <PeopleIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No conflicts found. Records can be safely merged.</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="preview" className="flex-1 min-h-0">
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground mb-4">
                  Preview of merged data ({mergedRecords.length} total records):
                </p>
                {mergedRecords.map((record, idx) => {
                  const hasConflict = conflicts.some(
                    (c) => c.local.student_id === record.student_id
                  );
                  return (
                    <div
                      key={idx}
                      className={cn(
                        "border rounded-lg p-3 flex items-center justify-between",
                        hasConflict && "bg-primary/5 border-primary"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        {getStatusIcon(record.status)}
                        <div>
                          <p className="font-medium text-sm">
                            {record.student_name ||
                              `Student ${record.student_id.slice(0, 8)}`}
                          </p>
                          {record.remarks && (
                            <p className="text-xs text-muted-foreground">
                              {record.remarks}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(record.status)}
                        {hasConflict && (
                          <Badge variant="outline" className="text-xs">
                            Merged
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter className="flex-shrink-0 gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="outline"
            onClick={() => onResolve("keep-server")}
            className="flex items-center gap-2"
          >
            <DownloadIcon className="h-4 w-4" />
            Keep Server
          </Button>
          <Button
            variant="outline"
            onClick={() => onResolve("keep-mine")}
            className="flex items-center gap-2"
          >
            <UploadIcon className="h-4 w-4" />
            Keep Mine
          </Button>
          <Button onClick={handleMerge} className="flex items-center gap-2">
            <RefreshIcon className="h-4 w-4" />
            Merge ({mergedRecords.length} records)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
