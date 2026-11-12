/**
 * Advanced Analytics Page
 * Report builder and template management
 */

import { useState } from "react";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import { useReportTemplates } from "@/hooks/useReportTemplates";
import { ReportBuilder } from "@/components/analytics/ReportBuilder";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorState } from "@/components/shared/ErrorState";
import { Box } from "@mui/material";

export default function AdvancedAnalytics() {
  const { templates, isLoading, error, refetch, deleteTemplate } = useReportTemplates();
  const [selectedTab, setSelectedTab] = useState("templates");

  const getTypeIcon = (_type: string) => {
    return <BarChartIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />;
  };

  return (
    <Box sx={{ maxWidth: '80rem', mx: 'auto', px: { xs: 0, sm: 3 }, py: { xs: 2, sm: 5 }, minWidth: 0 }}>
      <Box sx={{ mb: 4 }}>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Advanced Analytics</Box>
        <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary', mt: 1 }}>
          Build custom reports and analytics dashboards
        </Box>
      </Box>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList sx={{ height: 'auto', flexWrap: 'wrap' }}>
          <TabsTrigger value="templates" sx={{ minHeight: '48px' }}>
            <DescriptionIcon sx={{ height: 16, width: 16, mr: 1 }} aria-hidden="true" />
            Templates
          </TabsTrigger>
          <TabsTrigger value="scheduled" sx={{ minHeight: '48px' }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16, mr: 1 }} aria-hidden="true" />
            Scheduled Reports
          </TabsTrigger>
          <TabsTrigger value="builder" sx={{ minHeight: '48px' }} disabled={isLoading || Boolean(error)}>
            <BarChartIcon sx={{ height: 16, width: 16, mr: 1 }} aria-hidden="true" />
            Report Builder
          </TabsTrigger>
        </TabsList>

        <TabsContent value="templates" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 3 }}>
          {isLoading ? (
            <Box role="status" aria-busy="true" sx={{ textAlign: 'center', py: 8, fontSize: '1.25rem', color: 'text.secondary' }}>Loading templates...</Box>
          ) : error ? (
            <ErrorState
              error={error}
              title="Report templates unavailable"
              message="Templates could not be loaded. Retry before creating or deleting templates."
              retry={() => { void refetch(); }}
              retryLabel="Retry templates"
            />
          ) : templates.length === 0 ? (
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 6 }}>
                <DescriptionIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
                <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No report templates yet</Box>
                <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary' }}>
                  Create your first template using the Report Builder
                </Box>
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
              {templates.map((template) => (
                <Card key={template.id}>
                  <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, flex: 1 }}>
                        {getTypeIcon(template.report_type)}
                        <div>
                          <CardTitle sx={{ fontSize: '1.125rem' }}>{template.name}</CardTitle>
                          <CardDescription sx={{ mt: 0.5 }}>
                            {template.description}
                          </CardDescription>
                        </div>
                      </Box>
                    </Box>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Badge variant="outline">
                        {template.report_type}
                      </Badge>
                       <Box sx={{ display: 'flex', gap: 1.5 }}>
                         <Button
                           variant="outline"
                           onClick={() => deleteTemplate(template.id)}
                           aria-label={`Delete ${template.name}`}
                           sx={{ minHeight: '48px', minWidth: '48px' }}
                         >
                           <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                         </Button>
                       </Box>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </TabsContent>

        <TabsContent value="scheduled" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 6 }}>
              <CalendarTodayIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No scheduled reports</Box>
              <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary' }}>
                Schedule reports to be generated and delivered automatically
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="builder" sx={{ mt: 3 }}>
          {!isLoading && !error && <ReportBuilder />}
        </TabsContent>
      </Tabs>
    </Box>
  );
}
