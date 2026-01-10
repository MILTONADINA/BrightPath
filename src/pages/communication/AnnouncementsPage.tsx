/**
 * Announcements Page
 * View and manage school announcements
 */

import CampaignIcon from "@mui/icons-material/Campaign";
import { ErrorState } from "@/components/shared/ErrorState";
import InfoIcon from "@mui/icons-material/Info";
import WarningIcon from "@mui/icons-material/Warning";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Announcement { id: string; title: string; message: string; type?: string; priority?: string; target_audience?: string; is_published?: boolean; start_date?: string; end_date?: string; created_at: string; }

export default function AnnouncementsPage() {
  const { t } = useTranslation('pages');
  const { announcements, isLoading, error } = useAnnouncements();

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
  const typedAnnouncements = (announcements || []) as Announcement[];
  const published = typedAnnouncements.filter(a => a.is_published);
  const high = typedAnnouncements.filter(a => a.priority === "high");

  const typeColors: Record<string, string> = { info: "bg-blue-100 text-blue-800", warning: "bg-yellow-100 text-yellow-800", error: "bg-red-100 text-red-800", success: "bg-green-100 text-green-800" };
  const priorityColors: Record<string, string> = { low: "bg-gray-100 text-gray-800", medium: "bg-yellow-100 text-yellow-800", high: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Announcements" description="View and manage school announcements" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <CampaignIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedAnnouncements.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Published</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{published.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Priority</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{high.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Drafts</CardTitle>
            <InfoIcon className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-600">{typedAnnouncements.length - published.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Announcements</CardTitle><CardDescription>{typedAnnouncements.length} announcements</CardDescription></CardHeader>
        <CardContent>
          {typedAnnouncements.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead className="text-center">Priority</TableHead><TableHead>Target</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAnnouncements.slice(0, 30).map((ann) => (
                  <TableRow key={ann.id}>
                    <TableCell>{format(new Date(ann.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell className="font-medium max-w-xs truncate">{ann.title}</TableCell>
                    <TableCell><Badge className={typeColors[ann.type || "info"] || ""}>{ann.type || "info"}</Badge></TableCell>
                    <TableCell className="text-center"><Badge className={priorityColors[ann.priority || "low"] || ""}>{ann.priority || "low"}</Badge></TableCell>
                    <TableCell>{ann.target_audience || "All"}</TableCell>
                    <TableCell className="text-center">{ann.is_published ? <Badge className="bg-green-100 text-green-800">Published</Badge> : <Badge variant="outline">Draft</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><CampaignIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No announcements</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
