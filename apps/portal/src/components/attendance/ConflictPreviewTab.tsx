/**
 * Conflict Preview Tab - Preview of merged attendance data
 * Extracted from ConflictResolutionDialog.tsx
 */

import Box from "@mui/material/Box";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import type { AttendanceRecord, ConflictEntry, StatusIconFn, StatusBadgeFn } from "./conflictTypes";

interface ConflictPreviewTabProps {
  mergedRecords: AttendanceRecord[];
  conflicts: ConflictEntry[];
  getStatusIcon: StatusIconFn;
  getStatusBadge: StatusBadgeFn;
}

export function ConflictPreviewTab({
  mergedRecords,
  conflicts,
  getStatusIcon,
  getStatusBadge,
}: ConflictPreviewTabProps) {
  return (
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
  );
}
