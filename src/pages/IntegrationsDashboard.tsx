import { GoogleClassroomSync } from '@/integrations/google-classroom/ClassroomSync';
import AddIcon from "@mui/icons-material/Add";
import CloudIcon from "@mui/icons-material/Cloud";
import PeopleIcon from "@mui/icons-material/People";
import SettingsIcon from "@mui/icons-material/Settings";
import VideocamIcon from "@mui/icons-material/Videocam";
import { ZoomIntegration } from '@/integrations/zoom/ZoomIntegration';
import { TeamsIntegration } from '@/integrations/teams/TeamsIntegration';
import { TeamsIntegration } from '@/integrations/teams/TeamsIntegration';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export default function IntegrationsDashboard() {
    const { data: integrations } = useQuery({
        queryKey: ['all-integrations'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('integrations')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            return data;
        },
    });

    const connectedCount = integrations?.filter(i => i.status === 'active').length || 0;
    const totalIntegrations = 5; // Total available integrations

    return (
        <div className="space-y-6 p-6">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Integrations</h1>
                <p className="text-muted-foreground">
                    Connect BrightPath with your favorite tools and services
                </p>
            </div>

            {/* Stats */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Connected</CardTitle>
                        <CloudIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{connectedCount}</div>
                        <p className="text-xs text-muted-foreground">
                            of {totalIntegrations} available
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Active Syncs</CardTitle>
                        <SettingsIcon className="h-4 w-4 text-muted-foreground animate-spin" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {integrations?.filter(i => i.auto_sync).length || 0}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Real-time synchronization
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Last Sync</CardTitle>
                        <CloudIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {integrations?.[0]?.last_sync_at
                                ? new Date(integrations[0].last_sync_at).toLocaleTimeString()
                                : 'Never'
                            }
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Most recent sync
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Integration Tabs */}
            <Tabs defaultValue="classroom" className="space-y-6">
                <TabsList className="grid w-full grid-cols-3 lg:w-[600px]">
                    <TabsTrigger value="classroom">Google Classroom</TabsTrigger>
                    <TabsTrigger value="teams">Microsoft Teams</TabsTrigger>
                    <TabsTrigger value="zoom">Zoom</TabsTrigger>
                </TabsList>

                <TabsContent value="classroom">
                    <GoogleClassroomSync />
                </TabsContent>

                <TabsContent value="teams">
                    <TeamsIntegration />
                </TabsContent>

                <TabsContent value="zoom">
                    <ZoomIntegration />
                </TabsContent>
            </Tabs>

            {/* Available Integrations */}
            <Card>
                <CardHeader>
                    <CardTitle>Available Integrations</CardTitle>
                    <CardDescription>More integrations to enhance your workflow</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-4 md:grid-cols-2">
                        {[
                            { id: 'slack', name: 'Slack', description: 'Team communication', icon: '💬' },
                            { id: 'google_drive', name: 'Google Drive', description: 'File storage', icon: '📁' },
                        ].map((integration) => {
                            const isConnected = integrations?.some(i => i.provider === integration.id && i.status === 'active');

                            return (
                                <div key={integration.id} className="flex items-center justify-between border rounded-lg p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="text-3xl">{integration.icon}</div>
                                        <div>
                                            <p className="font-medium">{integration.name}</p>
                                            <p className="text-sm text-muted-foreground">{integration.description}</p>
                                        </div>
                                    </div>
                                    <Button
                                        variant={isConnected ? "outline" : "default"}
                                        disabled={isConnected}
                                        onClick={async () => {
                                            if (isConnected) return;
                                            try {
                                                const { error } = await supabase
                                                    .from('integrations')
                                                    .insert({
                                                        tenant_id: (await supabase.auth.getUser()).data.user?.user_metadata?.tenant_id,
                                                        // Note: In real app, tenant_id is often handled by RLS or trigger, 
                                                        // but here we might need to fetch it or rely on RLS with default using auth.uid() -> tenant lookup
                                                        // For safety, let's rely on RLS or ensure we have context. 
                                                        // The query above used simple select.
                                                        provider: integration.id,
                                                        status: 'active',
                                                        config: { connected_at: new Date().toISOString() }
                                                    });
                                                if (error) throw error;
                                                window.location.reload(); // Simple reload to refresh state
                                            } catch (e) {
                                                console.error(e);
                                            }
                                        }}
                                    >
                                        {isConnected ? "Connected" : "Connect"}
                                    </Button>
                                </div>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
