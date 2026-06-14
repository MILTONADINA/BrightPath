/**
 * ApplicationDetailDialog — read-only detail view for a university application.
 * Renders the already-loaded row data (no extra backend call: the list endpoint
 * returns the full record and the backend exposes no detail-by-id route).
 */

import React from "react";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import type { UniversityApplication } from "@/lib/api/institution";

interface ApplicationDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  application: UniversityApplication | null;
  studentName: string;
}

const DetailRow: React.FC<{ label: string; value: React.ReactNode }> = ({
  label,
  value,
}) => (
  <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}>
    <Box
      component="span"
      sx={{ fontSize: "0.75rem", fontWeight: 500, color: "text.secondary" }}
    >
      {label}
    </Box>
    <Box component="span" sx={{ fontSize: "0.875rem" }}>
      {value || "—"}
    </Box>
  </Box>
);

const ApplicationDetailDialog: React.FC<ApplicationDetailDialogProps> = ({
  open,
  onOpenChange,
  application,
  studentName,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: "lg" }}>
        <DialogHeader>
          <DialogTitle>Application Details</DialogTitle>
          <DialogDescription>
            University application record (read-only)
          </DialogDescription>
        </DialogHeader>
        {application && (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
              gap: 2,
            }}
          >
            <DetailRow label="Student" value={studentName} />
            <DetailRow
              label="Status"
              value={
                <Badge variant="secondary">
                  {application.status.replace("_", " ")}
                </Badge>
              }
            />
            <DetailRow label="University" value={application.university_name} />
            <DetailRow label="Country" value={application.country} />
            <DetailRow label="Program" value={application.program_applied} />
            <DetailRow
              label="Application Date"
              value={format(
                new Date(application.application_date),
                "MMM d, yyyy",
              )}
            />
            <DetailRow
              label="Reference"
              value={application.application_ref}
            />
            <DetailRow
              label="Deadline"
              value={
                application.deadline
                  ? format(new Date(application.deadline), "MMM d, yyyy")
                  : undefined
              }
            />
            {application.notes && (
              <Box sx={{ gridColumn: "1 / -1" }}>
                <DetailRow label="Notes" value={application.notes} />
              </Box>
            )}
          </Box>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ApplicationDetailDialog;
