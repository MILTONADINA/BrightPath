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
import { Box } from "@mui/material";

export default function CommunicationHub() {
  const { templates, pendingApprovals, isLoading } = useCommunicationTemplates();
  const [selectedTab, setSelectedTab] = useState("templates");

  return (
    <Box sx={{ maxWidth: '80rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: 4 }}>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Communication Hub</Box>
        <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary', mt: 1 }}>
          Manage messaging templates and approval workflows
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, gap: 4, mb: 4 }}>
        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <CardDescription>Active Templates</CardDescription>
            <CardTitle sx={{ fontSize: '1.875rem' }}>{templates.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontSize: '1.125rem', color: 'text.secondary' }}>
              <DescriptionIcon sx={{ height: 16, width: 16 }} />
              <span>Ready to use</span>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <CardDescription>Pending Approvals</CardDescription>
            <CardTitle sx={{ fontSize: '1.875rem' }}>{pendingApprovals.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontSize: '1.125rem', color: 'text.secondary' }}>
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
              <span>Awaiting review</span>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <CardDescription>Messages Sent (30d)</CardDescription>
            <CardTitle sx={{ fontSize: '1.875rem' }}>0</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontSize: '1.125rem', color: 'text.secondary' }}>
              <MailIcon sx={{ height: 16, width: 16 }} />
              <span>Across all channels</span>
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="templates">
            <DescriptionIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Templates ({templates.length})
          </TabsTrigger>
          <TabsTrigger value="approvals">
            <CheckCircleIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Approvals ({pendingApprovals.length})
          </TabsTrigger>
          <TabsTrigger value="create">
            <MailIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Create Template
          </TabsTrigger>
        </TabsList>

        <TabsContent value="templates" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 3 }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 8, fontSize: '1.25rem', color: 'text.secondary' }}>Loading templates...</Box>
          ) : templates.length === 0 ? (
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 6 }}>
                <DescriptionIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
                <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No templates yet</Box>
                <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary' }}>
                  Create your first communication template
                </Box>
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, gap: 2 }}>
              {templates.map((template) => (
                <Card key={template.id}>
                  <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <CardTitle sx={{ fontSize: '1.125rem' }}>{template.template_name}</CardTitle>
                      <Badge variant="outline">
                        {template.template_type}
                      </Badge>
                    </Box>
                  </CardHeader>
                  <CardContent>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
                      {template.subject_template}
                    </Box>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {template.default_channels.map((channel) => (
                        <Badge key={channel} variant="secondary" sx={{ fontSize: '0.75rem' }}>
                          {channel}
                        </Badge>
                      ))}
                    </Box>
                    {template.requires_approval && (
                      <Badge variant="outline" sx={{ mt: 1, fontSize: '0.75rem' }}>
                        Requires Approval
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </TabsContent>

        <TabsContent value="approvals" sx={{ mt: 3 }}>
          <ApprovalQueue />
        </TabsContent>

        <TabsContent value="create" sx={{ mt: 3 }}>
          <CommunicationTemplateForm />
        </TabsContent>
      </Tabs>
    </Box>
  );
}
