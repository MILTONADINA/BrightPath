/**
 * Conflict Compare Tab - Side-by-side comparison of local vs server records
 * Extracted from ConflictResolutionDialog.tsx
 */

import Box from "@mui/material/Box";
import DownloadIcon from "@mui/icons-material/Download";
import PeopleIcon from "@mui/icons-material/People";
import UploadIcon from "@mui/icons-material/Upload";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import type { AttendanceRecord, ConflictEntry, StatusIconFn, StatusBadgeFn } from "./conflictTypes";

interface ConflictCompareTabProps {
  conflicts: ConflictEntry[];
  getStatusIcon: StatusIconFn;
  getStatusBadge: StatusBadgeFn;
}

export function ConflictCompareTab({ conflicts, getStatusIcon, getStatusBadge }: ConflictCompareTabProps) {
  return (
    <ScrollArea sx={{ height: '400px', pr: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {conflicts.length > 0 ? (
          conflicts.map((conflict, idx) => (
            <ConflictItem
              key={idx}
              conflict={conflict}
              getStatusIcon={getStatusIcon}
              getStatusBadge={getStatusBadge}
            />
          ))
        ) : (
          <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <p>No conflicts found. Records can be safely merged.</p>
          </Box>
        )}
      </Box>
    </ScrollArea>
  );
}

function ConflictItem({
  conflict,
  getStatusIcon,
  getStatusBadge,
}: {
  conflict: ConflictEntry;
  getStatusIcon: StatusIconFn;
  getStatusBadge: StatusBadgeFn;
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>
            <UploadIcon sx={{ height: 16, width: 16 }} />
            Your Offline Changes
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            <DownloadIcon sx={{ height: 16, width: 16 }} />
            Server Data
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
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
        <Box sx={{ pt: 1, borderTop: 1, borderColor: 'divider' }}>
          <Box component="p" sx={{ fontSize: '0.75rem', fontWeight: 500, mb: 1 }}>
            Differences:
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {conflict.differences.map((diff, diffIdx) => (
              <Box
                key={diffIdx}
                sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.75rem' }}
              >
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  {diff.field}:
                </Box>
                <Box component="span" sx={{ color: 'primary.main' }}>
                  "{diff.local}"
                </Box>
                <Box component="span" sx={{ color: 'text.secondary' }}>-&gt;</Box>
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  "{diff.server}"
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}
