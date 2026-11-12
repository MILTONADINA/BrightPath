/**
 * Assessments table and recently published list for GradePublishing
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import { formatDbDate } from "@/lib/db-calendar-date";

interface AssessmentItem {
  id: string;
  name: string;
  status: string;
  date?: string | null;
  subjects?: { name?: string } | null;
  classes?: { name?: string } | null;
  [key: string]: unknown;
}

function getStatusBadge(status: string | null, releasedAt: string | null) {
  if (releasedAt || status === "released") {
    return (
      <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
        <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
        Released
      </Badge>
    );
  }
  if (status === "verified") {
    return (
      <Badge variant="secondary">
        <FactCheckIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
        Verified
      </Badge>
    );
  }
  return (
    <Badge variant="outline">
      <AccessTimeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
      {status || "draft"}
    </Badge>
  );
}

interface VerifiedAssessmentsTableProps {
  readyToPublish: AssessmentItem[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
}

export function VerifiedAssessmentsTable({
  readyToPublish,
  selectedIds,
  onToggleSelect,
  onSelectAll,
}: VerifiedAssessmentsTableProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Verified Assessments</CardTitle>
            <CardDescription>
              Select assessments to publish grades to students and parents
            </CardDescription>
          </div>
          {readyToPublish.length > 0 && (
            <Button variant="outline" size="sm" onClick={onSelectAll}>
              {selectedIds.size === readyToPublish.length
                ? "Deselect All"
                : "Select All"}
            </Button>
          )}
        </Box>
      </CardHeader>
      <CardContent>
        {readyToPublish.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead sx={{ width: 48 }}>
                  <Checkbox
                    checked={
                      selectedIds.size === readyToPublish.length &&
                      readyToPublish.length > 0
                    }
                    onCheckedChange={onSelectAll}
                  />
                </TableHead>
                <TableHead>Assessment</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {readyToPublish.map((assessment) => (
                <TableRow key={assessment.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.has(assessment.id)}
                      onCheckedChange={() => onToggleSelect(assessment.id)}
                    />
                  </TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>
                    {assessment.name}
                  </TableCell>
                  <TableCell>{assessment.subjects?.name || "N/A"}</TableCell>
                  <TableCell>
                    {assessment.classes?.name || "N/A"}
                  </TableCell>
                  <TableCell>
                    {assessment.date
                      ? formatDbDate(assessment.date, "MMM d, yyyy")
                      : "N/A"}
                  </TableCell>
                  <TableCell>
                    {getStatusBadge(assessment.status, null)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <FactCheckIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>
              No verified assessments ready to publish
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
              Assessments must be verified before they can be published
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

interface RecentlyPublishedProps {
  published: AssessmentItem[];
}

export function RecentlyPublished({ published }: RecentlyPublishedProps) {
  if (published.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          Recently Published
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {published.slice(0, 5).map((assessment) => (
            <Box
              key={assessment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px', bgcolor: (t) => alpha(t.palette.success.light, 0.15) }}>
              <div>
                <Box component="p" sx={{ fontWeight: 500 }}>{assessment.name}</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {assessment.subjects?.name} •{" "}
                  {assessment.classes?.name}
                </Box>
              </div>
              <Box sx={{ textAlign: 'right', fontSize: '0.875rem', color: 'text.secondary' }}>
                {assessment.status === "released" && <span>Released</span>}
              </Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
