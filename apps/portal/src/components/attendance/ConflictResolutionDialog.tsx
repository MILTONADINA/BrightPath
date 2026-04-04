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
import RefreshIcon from "@mui/icons-material/Refresh";
import UploadIcon from "@mui/icons-material/Upload";
import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";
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
import { Badge } from "@/components/ui/badge";
import type { AttendanceRecord, ConflictEntry } from "./conflictTypes";
import { ConflictCompareTab } from "./ConflictCompareTab";
import { ConflictPreviewTab } from "./ConflictPreviewTab";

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

function mergeAttendanceRecords(
  local: AttendanceRecord[],
  server: AttendanceRecord[]
): AttendanceRecord[] {
  const studentMap = new Map<string, AttendanceRecord>();
  server.forEach((record) => { studentMap.set(record.student_id, { ...record }); });
  local.forEach((localRecord) => {
    const existing = studentMap.get(localRecord.student_id);
    if (existing) {
      studentMap.set(localRecord.student_id, { ...localRecord, remarks: localRecord.remarks || existing.remarks });
    } else {
      studentMap.set(localRecord.student_id, localRecord);
    }
  });
  return Array.from(studentMap.values());
}

function compareRecords(
  local: AttendanceRecord,
  server: AttendanceRecord
): { field: string; local: string; server: string }[] {
  const differences: { field: string; local: string; server: string }[] = [];
  if (local.status !== server.status) differences.push({ field: "Status", local: local.status, server: server.status });
  if (local.remarks !== server.remarks) differences.push({ field: "Remarks", local: local.remarks || "(none)", server: server.remarks || "(none)" });
  return differences;
}

export function ConflictResolutionDialog({ open, onClose, onResolve, conflictData }: ConflictResolutionDialogProps) {
  const [selectedTab, setSelectedTab] = useState<"compare" | "preview">("compare");

  const localRecords = useMemo(() => {
    if (!conflictData) return [];
    return Array.isArray(conflictData.local) ? conflictData.local : [conflictData.local];
  }, [conflictData]);

  const serverRecords = useMemo(() => {
    if (!conflictData) return [];
    return Array.isArray(conflictData.server) ? conflictData.server : [conflictData.server];
  }, [conflictData]);

  const mergedRecords = useMemo(() => {
    if (!conflictData || localRecords.length === 0 || serverRecords.length === 0) return [];
    return mergeAttendanceRecords(localRecords, serverRecords);
  }, [conflictData, localRecords, serverRecords]);

  const conflicts = useMemo(() => {
    const conflictMap = new Map<string, ConflictEntry>();
    localRecords.forEach((local) => {
      const server = serverRecords.find((s) => s.student_id === local.student_id);
      if (server) {
        const differences = compareRecords(local, server);
        if (differences.length > 0) conflictMap.set(local.student_id, { local, server, differences });
      }
    });
    return Array.from(conflictMap.values());
  }, [localRecords, serverRecords]);

  if (!conflictData) return null;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case ATTENDANCE_STATUS_VALUES.PRESENT: return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case ATTENDANCE_STATUS_VALUES.ABSENT: return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      case ATTENDANCE_STATUS_VALUES.LATE: return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      default: return null;
    }
  };

  const getStatusBadge = (status: string) => (
    <Badge
      variant={status === ATTENDANCE_STATUS_VALUES.PRESENT ? "default" : status === ATTENDANCE_STATUS_VALUES.ABSENT ? "destructive" : status === ATTENDANCE_STATUS_VALUES.LATE ? "secondary" : "outline"}
      sx={{ fontSize: '0.75rem' }}
    >
      {status.toUpperCase()}
    </Badge>
  );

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
                {conflictData.sessionInfo.period && ` • ${conflictData.sessionInfo.period}`}
              </Box>
            )}
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            We found {conflicts.length} conflicting record{conflicts.length !== 1 ? "s" : ""} where both your offline changes and server data have different values. Choose how to resolve this conflict.
          </AlertDescription>
        </Alert>

        <Tabs value={selectedTab} onValueChange={(v) => setSelectedTab(v as typeof selectedTab)} sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="compare">Compare Changes</TabsTrigger>
            <TabsTrigger value="preview">Preview Merge</TabsTrigger>
          </TabsList>
          <TabsContent value="compare" sx={{ flex: 1, minHeight: 0 }}>
            <ConflictCompareTab conflicts={conflicts} getStatusIcon={getStatusIcon} getStatusBadge={getStatusBadge} />
          </TabsContent>
          <TabsContent value="preview" sx={{ flex: 1, minHeight: 0 }}>
            <ConflictPreviewTab mergedRecords={mergedRecords} conflicts={conflicts} getStatusIcon={getStatusIcon} getStatusBadge={getStatusBadge} />
          </TabsContent>
        </Tabs>

        <DialogFooter sx={{ flexShrink: 0, gap: 1 }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="outline" onClick={() => onResolve("keep-server")} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DownloadIcon sx={{ height: 16, width: 16 }} /> Keep Server
          </Button>
          <Button variant="outline" onClick={() => onResolve("keep-mine")} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <UploadIcon sx={{ height: 16, width: 16 }} /> Keep Mine
          </Button>
          <Button onClick={() => onResolve("merge", mergedRecords)} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <RefreshIcon sx={{ height: 16, width: 16 }} /> Merge ({mergedRecords.length} records)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
