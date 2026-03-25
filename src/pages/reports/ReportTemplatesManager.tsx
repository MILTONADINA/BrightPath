/**
 * Report Templates Manager
 * Manage reusable analytics report templates
 */

import DescriptionIcon from "@mui/icons-material/Description";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import PublicIcon from "@mui/icons-material/Public";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useReportTemplates } from "@/hooks/useReportTemplates";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface ReportTemplate { id: string; name: string; description?: string; report_type: string; is_public?: boolean; created_at: string }

export default function ReportTemplatesManager() {
  const { t } = useTranslation('pages');
  const { templates, isLoading, deleteTemplate, isDeleting, error } = useReportTemplates();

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
  const typedTemplates = (templates || []) as ReportTemplate[];
  const publicTemplates = typedTemplates.filter(t => t.is_public);
  const financeTemplates = typedTemplates.filter(t => t.report_type === "finance");
  const academicTemplates = typedTemplates.filter(t => t.report_type === "academic");

  const typeColors: Record<string, string> = { finance: "bg-green-100 text-green-800", academic: "bg-blue-100 text-blue-800", attendance: "bg-purple-100 text-purple-800", enrollment: "bg-orange-100 text-orange-800", custom: "bg-gray-100 text-gray-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Report Templates" description="Manage reusable report templates" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Templates</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedTemplates.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Public</CardTitle>
            <PublicIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{publicTemplates.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Finance</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{financeTemplates.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Academic</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{academicTemplates.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Templates</CardTitle><CardDescription>{typedTemplates.length} templates</CardDescription></CardHeader>
        <CardContent>
          {typedTemplates.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'center' }}>Public</TableHead><TableHead>Created</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTemplates.slice(0, 15).map((t) => (
                  <TableRow key={t.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{t.name}</TableCell>
                    <TableCell><Badge className={typeColors[t.report_type] || ""}>{t.report_type}</Badge></TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={t.is_public ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{t.is_public ? "Yes" : "No"}</Badge></TableCell>
                    <TableCell>{format(new Date(t.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" onClick={() => deleteTemplate(t.id)} disabled={isDeleting} sx={{ color: 'error.main' }}>
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No templates</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
