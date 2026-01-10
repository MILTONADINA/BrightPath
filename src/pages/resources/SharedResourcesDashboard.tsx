/**
 * Shared Resources Dashboard
 * Browse and manage shared resources across schools
 */

import ShareIcon from "@mui/icons-material/Share";
import { ErrorState } from "@/components/shared/ErrorState";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import DownloadIcon from "@mui/icons-material/Download";
import StarIcon from "@mui/icons-material/Star";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useSharedResources } from "@/hooks/useSharedResources";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface SharedResource { id: string; title: string; description?: string; resource_type?: string; is_published?: boolean; download_count?: number; rating_avg?: number; created_at: string }

export default function SharedResourcesDashboard() {
  const { t } = useTranslation('pages');
  const { resources, isLoading, error } = useSharedResources();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedResources = (resources || []) as SharedResource[];
  const published = typedResources.filter(r => r.is_published);
  const totalDownloads = typedResources.reduce((s, r) => s + (r.download_count || 0), 0);
  const avgRating = typedResources.length > 0 ? typedResources.reduce((s, r) => s + (r.rating_avg || 0), 0) / typedResources.length : 0;

  const typeColors: Record<string, string> = { course_material: "bg-blue-100 text-blue-800", assessment: "bg-green-100 text-green-800", lesson_plan: "bg-purple-100 text-purple-800", policy: "bg-orange-100 text-orange-800", template: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Shared Resources" description="Browse shared resources" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Resources</CardTitle>
            <FolderOpenIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedResources.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Published</CardTitle>
            <ShareIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{published.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Downloads</CardTitle>
            <DownloadIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalDownloads.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Rating</CardTitle>
            <StarIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{avgRating.toFixed(1)} ★</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Resources</CardTitle><CardDescription>{typedResources.length} resources</CardDescription></CardHeader>
        <CardContent>
          {typedResources.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead>Description</TableHead><TableHead className="text-center">Downloads</TableHead><TableHead className="text-center">Rating</TableHead><TableHead>Added</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedResources.slice(0, 15).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.title}</TableCell>
                    <TableCell><Badge className={typeColors[r.resource_type || ""] || "bg-gray-100 text-gray-800"}>{r.resource_type || "other"}</Badge></TableCell>
                    <TableCell className="max-w-[200px] truncate">{r.description || "-"}</TableCell>
                    <TableCell className="text-center">{r.download_count || 0}</TableCell>
                    <TableCell className="text-center">{r.rating_avg?.toFixed(1) || "-"} ★</TableCell>
                    <TableCell>{format(new Date(r.created_at), "MMM d, yyyy")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><FolderOpenIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No resources</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
