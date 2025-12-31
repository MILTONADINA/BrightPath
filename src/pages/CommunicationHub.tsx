/**
 * Communication Hub Page
 * Manage templates and approvals for organization-wide communication
 */

import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import MailIcon from "@mui/icons-material/Mail";
import { useCommunicationTemplates } from "@/hooks/useCommunicationTemplates";
import { CommunicationTemplateForm } from "@/components/communication/CommunicationTemplateForm";
import { ApprovalQueue } from "@/components/communication/ApprovalQueue";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function CommunicationHub() {
  const { templates, pendingApprovals, isLoading } = useCommunicationTemplates();
  const [selectedTab, setSelectedTab] = useState("templates");

  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold">Communication Hub</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Manage messaging templates and approval workflows
        </p>
      </div>

      <div className="grid gap-8 sm:gap-6 lg:grid-cols-3 mb-8 sm:mb-6">
        <Card>
          <CardHeader className="pb-4 sm:pb-3">
            <CardDescription>Active Templates</CardDescription>
            <CardTitle className="text-5xl sm:text-3xl">{templates.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-sm text-muted-foreground">
              <DescriptionIcon className="h-6 w-6 sm:h-4 sm:w-4" />
              <span>Ready to use</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4 sm:pb-3">
            <CardDescription>Pending Approvals</CardDescription>
            <CardTitle className="text-5xl sm:text-3xl">{pendingApprovals.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-sm text-muted-foreground">
              <CheckCircleIcon className="h-6 w-6 sm:h-4 sm:w-4" />
              <span>Awaiting review</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4 sm:pb-3">
            <CardDescription>Messages Sent (30d)</CardDescription>
            <CardTitle className="text-5xl sm:text-3xl">0</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-sm text-muted-foreground">
              <MailIcon className="h-6 w-6 sm:h-4 sm:w-4" />
              <span>Across all channels</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="templates" className="touch-manipulation">
            <DescriptionIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            Templates ({templates.length})
          </TabsTrigger>
          <TabsTrigger value="approvals" className="touch-manipulation">
            <CheckCircleIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            Approvals ({pendingApprovals.length})
          </TabsTrigger>
          <TabsTrigger value="create" className="touch-manipulation">
            <MailIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            Create Template
          </TabsTrigger>
        </TabsList>

        <TabsContent value="templates" className="space-y-6 sm:space-y-4 mt-8 sm:mt-6">
          {isLoading ? (
            <div className="text-center py-16 sm:py-12 text-xl sm:text-base text-muted-foreground">Loading templates...</div>
          ) : templates.length === 0 ? (
            <Card>
              <CardContent className="text-center py-16 sm:py-12">
                <DescriptionIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mx-auto mb-6 sm:mb-4" />
                <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No templates yet</h3>
                <p className="text-lg sm:text-base text-muted-foreground">
                  Create your first communication template
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {templates.map((template) => (
                <Card key={template.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg">{template.template_name}</CardTitle>
                      <Badge variant="outline">
                        {template.template_type}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-base sm:text-sm text-muted-foreground mb-4 sm:mb-3">
                      {template.subject_template}
                    </p>
                    <div className="flex flex-wrap gap-2 sm:gap-1">
                      {template.default_channels.map((channel) => (
                        <Badge key={channel} variant="secondary" className="text-sm sm:text-xs">
                          {channel}
                        </Badge>
                      ))}
                    </div>
                    {template.requires_approval && (
                      <Badge variant="outline" className="mt-3 sm:mt-2 text-sm sm:text-xs">
                        Requires Approval
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="approvals" className="mt-8 sm:mt-6">
          <ApprovalQueue />
        </TabsContent>

        <TabsContent value="create" className="mt-8 sm:mt-6">
          <CommunicationTemplateForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}
