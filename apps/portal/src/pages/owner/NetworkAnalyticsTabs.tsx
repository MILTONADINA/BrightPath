import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import ShareIcon from "@mui/icons-material/Share";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RetryError } from "@/components/common/RetryError";
import { MeasuredGpa, MeasuredMoney, MeasuredRate } from "@/components/owner/MeasuredMetric";
import { format } from "date-fns";
import Box from "@mui/material/Box";

export { AggregatedTab } from "./NetworkAggregatedTab";
export type { AggregatedReport, AggregatedTabProps } from "./NetworkAggregatedTab";

// `null` on a metric = NOT MEASURED. GET /owner/analytics/school-comparison
// computes only the two counts; the rest arrive as literal 0 placeholders and
// the API layer maps them to null (lib/api/owner/analytics-measured-metrics.ts).
// Rendering them as 0 / 0% / 0.00 reported a fabricated network-wide collection
// and attendance collapse as measurement — INV-TRUTH-002.
interface SchoolComparison {
  school_id: string;
  school_name: string;
  student_count: number;
  staff_count: number;
  total_revenue: string | null;
  currency?: string | null;
  collection_rate: number | null;
  attendance_rate: number | null;
  avg_gpa: number | null;
  active_plan: string | null;
}

interface SharedResource { resource_type: string; resource_name: string; shared_by: string; created_at: string }

interface School { id: string; name: string }

interface ComparisonTabProps {
  isLoading: boolean;
  schoolComparison?: SchoolComparison[];
  onExport: () => void;
  /** Set when the comparison read failed — an empty table must not stand in. */
  error?: unknown;
  onRetry?: () => void;
}

const COMPARISON_ERROR_MESSAGE =
  "School comparison could not be loaded, so no schools can be listed. This is NOT an empty network — retry once you are back online.";

export function ComparisonTab({ isLoading, schoolComparison, onExport, error, onRetry }: ComparisonTabProps) {
  return (
    <TabsContent value="comparison" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>School Performance Comparison</CardTitle>
              <CardDescription>Compare key metrics across all schools in your network</CardDescription>
            </div>
            <Button variant="outline" onClick={onExport} disabled={!!error}>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Export
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {error ? (
            <RetryError error={COMPARISON_ERROR_MESSAGE} onRetry={onRetry ?? (() => undefined)} />
          ) : isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
              <CircularProgress size={32} />
            </Box>
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>School</TableHead>
                    <TableHead>Students</TableHead>
                    <TableHead>Staff</TableHead>
                    <TableHead>Revenue</TableHead>
                    <TableHead>Collection Rate</TableHead>
                    <TableHead>Attendance</TableHead>
                    <TableHead>Avg GPA</TableHead>
                    <TableHead>Plan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schoolComparison?.map((school) => (
                    <TableRow key={school.school_id}>
                      <TableCell sx={{ fontWeight: 500 }}>{school.school_name}</TableCell>
                      <TableCell>{school.student_count}</TableCell>
                      <TableCell>{school.staff_count}</TableCell>
                      <TableCell>
                        <MeasuredMoney amount={school.total_revenue} currency={school.currency} />
                      </TableCell>
                      <TableCell>
                        <MeasuredRate value={school.collection_rate} goodAtLeast={80} />
                      </TableCell>
                      <TableCell>
                        <MeasuredRate value={school.attendance_rate} goodAtLeast={90} />
                      </TableCell>
                      <TableCell>
                        <MeasuredGpa value={school.avg_gpa} />
                      </TableCell>
                      <TableCell>
                        {school.active_plan ? <Badge variant="outline">{school.active_plan}</Badge> : <Badge variant="outline">No plan recorded</Badge>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  );
}

interface ResourcesTabProps {
  resourcesLoading: boolean;
  sharedResources?: SharedResource[];
  schools?: School[];
  /** Set when the shared-resources read failed — "none found" must not stand in. */
  error?: unknown;
  onRetry?: () => void;
}

const RESOURCES_ERROR_MESSAGE =
  "Shared resources could not be loaded. This is NOT confirmation that nothing is shared — retry once you are back online.";

export function ResourcesTab({ resourcesLoading, sharedResources, schools, error, onRetry }: ResourcesTabProps) {
  return (
    <TabsContent value="resources" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <CardTitle>Shared Resources</CardTitle>
          <CardDescription>Resources shared across your network</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <RetryError error={RESOURCES_ERROR_MESSAGE} onRetry={onRetry ?? (() => undefined)} />
          ) : resourcesLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
              <CircularProgress size={32} />
            </Box>
          ) : sharedResources && sharedResources.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Shared By</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sharedResources.map((resource, index) => (
                  <TableRow key={index}>
                    <TableCell>
                      <Badge variant="outline">{resource.resource_type}</Badge>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{resource.resource_name}</TableCell>
                    <TableCell>
                      {schools?.find((s) => s.id === resource.shared_by)?.name || resource.shared_by}
                    </TableCell>
                    <TableCell>{format(new Date(resource.created_at), "PP")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <ShareIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No shared resources found</p>
            </Box>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  );
}
