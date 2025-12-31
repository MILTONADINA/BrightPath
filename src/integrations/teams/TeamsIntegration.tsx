import { useState } from 'react';
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PeopleIcon from "@mui/icons-material/People";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface Team {
    id: string;
    displayName: string;
    description: string;
    createdDateTime: string;
}

export function TeamsIntegration() {
    const [syncing, setSyncing] = useState(false);
    const { toast } = useToast();

    const { data: integration } = useQuery({
        queryKey: ['teams-integration'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('integrations')
                .select('*')
                .eq('provider', 'microsoft_teams')
                .single();

            if (error && error.code !== 'PGRST116') throw error;
            return data;
        },
    });

    const { data: teams } = useQuery({
        queryKey: ['microsoft-teams'],
        queryFn: async () => {
            if (!integration?.access_token) return [];

            const response = await fetch('https://graph.microsoft.com/v1.0/me/joinedTeams', {
                headers: {
                    'Authorization': `Bearer ${integration.access_token}`,
                },
            });

            if (!response.ok) return [];
            const data = await response.json();
            return data.value as Team[];
        },
        enabled: !!integration?.access_token,
    });

    const connectTeams = () => {
        const clientId = import.meta.env.VITE_MICROSOFT_CLIENT_ID;
        const redirectUri = `${window.location.origin}/integrations/microsoft/callback`;
        const scope = 'Team.ReadBasic.All Team.Create User.Read';

        const authUrl = `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=${clientId}&response_type=code&redirect_uri=${redirectUri}&scope=${scope}`;
        window.location.href = authUrl;
    };

    const createTeamForClass = useMutation({
        mutationFn: async (className: string) => {
            setSyncing(true);

            const response = await fetch('https://graph.microsoft.com/v1.0/teams', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${integration?.access_token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    'template@odata.bind': 'https://graph.microsoft.com/v1.0/teamsTemplates(\'educationClass\')',
                    displayName: className,
                    description: `Class team for ${className}`
                }),
            });

            if (!response.ok) throw new Error('Failed to create team');
            return response.json();
        },
        onSuccess: () => {
            toast({
                title: 'Team Created',
                description: 'New class team created in Microsoft Teams.',
            });
            setSyncing(false);
        },
        onError: () => {
            toast({
                title: 'Error',
                description: 'Failed to create team.',
                variant: 'destructive',
            });
            setSyncing(false);
        }
    });

    if (!integration) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Microsoft Teams Integration</CardTitle>
                    <CardDescription>Collaborate with students and staff via Teams</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="text-center py-8">
                        <PeopleIcon className="h-16 w-16 mx-auto mb-4 text-[#6264A7]" />
                        <p className="text-muted-foreground mb-4">
                            Connect Microsoft Teams to create class groups and sync members
                        </p>
                        <Button onClick={connectTeams} className="gap-2">
                            <OpenInNewIcon className="h-4 w-4" />
                            Connect Microsoft Teams
                        </Button>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle>Microsoft Teams</CardTitle>
                            <CardDescription>Connected and active</CardDescription>
                        </div>
                        <Badge variant="default" className="gap-1">
                            <CheckCircleIcon className="h-3 w-3" />
                            Connected
                        </Badge>
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="p-4 border rounded-lg bg-muted/50">
                            <p className="text-sm font-medium text-muted-foreground">Active Teams</p>
                            <p className="text-3xl font-bold">{teams?.length || 0}</p>
                        </div>
                        <div className="p-4 border rounded-lg bg-muted/50">
                            <p className="text-sm font-medium text-muted-foreground">Assigned Users</p>
                            <p className="text-3xl font-bold">--</p>
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <Button
                            variant="outline"
                            onClick={() => { }} // Placeholder for full sync
                            className="gap-2"
                            disabled={syncing}
                        >
                            <RefreshIcon className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                            Sync Teams & Members
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {teams && teams.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Your Teams</CardTitle>
                        <CardDescription>Recently accessed class teams</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            {teams.slice(0, 5).map(team => (
                                <div key={team.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                                    <div>
                                        <p className="font-medium">{team.displayName}</p>
                                        <p className="text-xs text-muted-foreground">{team.description || 'No description'}</p>
                                    </div>
                                    <Badge variant="outline">Active</Badge>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
