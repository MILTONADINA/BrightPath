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

export default function AdvancedAnalytics() {
  const { templates, isLoading, deleteTemplate } = useReportTemplates();
  const [selectedTab, setSelectedTab] = useState("templates");

  const getTypeIcon = (type: string) => {
    return <BarChartIcon className="h-4 w-4" />;
  };

  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold">Advanced Analytics</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Build custom reports and analytics dashboards
        </p>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="templates" className="touch-manipulation">
            <DescriptionIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            Templates
          </TabsTrigger>
          <TabsTrigger value="scheduled" className="touch-manipulation">
            <CalendarTodayIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            Scheduled Reports
          </TabsTrigger>
          <TabsTrigger value="builder" className="touch-manipulation">
            <BarChartIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            Report Builder
          </TabsTrigger>
        </TabsList>

        <TabsContent value="templates" className="space-y-6 sm:space-y-4 mt-8 sm:mt-6">
          {isLoading ? (
            <div className="text-center py-16 sm:py-12 text-xl sm:text-base text-muted-foreground">Loading templates...</div>
          ) : templates.length === 0 ? (
            <Card>
              <CardContent className="text-center py-16 sm:py-12">
                <DescriptionIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mx-auto mb-6 sm:mb-4" />
                <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No report templates yet</h3>
                <p className="text-lg sm:text-base text-muted-foreground">
                  Create your first template using the Report Builder
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {templates.map((template) => (
                <Card key={template.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-2 flex-1">
                        {getTypeIcon(template.report_type)}
                        <div>
                          <CardTitle className="text-lg">{template.name}</CardTitle>
                          <CardDescription className="mt-1">
                            {template.description}
                          </CardDescription>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">
                        {template.report_type}
                      </Badge>
                       <div className="flex gap-3 sm:gap-2">
                         <Button
                           variant="ghost"
                           size="sm"
                           onClick={() => deleteTemplate(template.id)}
                           className="touch-manipulation min-h-[48px] min-w-[48px] sm:min-h-[36px] sm:min-w-[36px]"
                         >
                           <DeleteIcon className="h-6 w-6 sm:h-4 sm:w-4" />
                         </Button>
                       </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="scheduled" className="space-y-6 sm:space-y-4 mt-8 sm:mt-6">
          <Card>
            <CardContent className="text-center py-16 sm:py-12">
              <CalendarTodayIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mx-auto mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No scheduled reports</h3>
              <p className="text-lg sm:text-base text-muted-foreground">
                Schedule reports to be generated and delivered automatically
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="builder" className="mt-8 sm:mt-6">
          <ReportBuilder />
        </TabsContent>
      </Tabs>
    </div>
  );
}
