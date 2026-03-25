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
import Box from "@mui/material/Box";

interface SharedResource { id: string; title: string; description?: string; resource_type?: string; is_published?: boolean; download_count?: number; rating_avg?: number; created_at: string }

export default function SharedResourcesDashboard() {
  const { t } = useTranslation('pages');
  const { resources, isLoading, error } = useSharedResources();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Shared Resources" description="Browse shared resources" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Resources</CardTitle>
            <FolderOpenIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedResources.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published</CardTitle>
            <ShareIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{published.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Downloads</CardTitle>
            <DownloadIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalDownloads.toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Rating</CardTitle>
            <StarIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{avgRating.toFixed(1)} ★</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Resources</CardTitle><CardDescription>{typedResources.length} resources</CardDescription></CardHeader>
        <CardContent>
          {typedResources.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'center' }}>Downloads</TableHead><TableHead sx={{ textAlign: 'center' }}>Rating</TableHead><TableHead>Added</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedResources.slice(0, 15).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{r.title}</TableCell>
                    <TableCell><Badge className={typeColors[r.resource_type || ""] || "bg-gray-100 text-gray-800"}>{r.resource_type || "other"}</Badge></TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{r.download_count || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{r.rating_avg?.toFixed(1) || "-"} ★</TableCell>
                    <TableCell>{format(new Date(r.created_at), "MMM d, yyyy")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><FolderOpenIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No resources</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
