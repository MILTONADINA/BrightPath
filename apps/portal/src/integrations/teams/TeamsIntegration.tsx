import { useState } from 'react';
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PeopleIcon from "@mui/icons-material/People";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { backendApi } from '@/lib/api/backendApi';
import { useToast } from '@/hooks/useToast';
import { spin } from '@/theme/motion';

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
            try {
                const { data } = await backendApi.get('/integrations/provider/microsoft_teams');
                return data;
            } catch (err) {
                const status = (err as { response?: { status?: number } })?.response?.status;
                if (status === 404) return null;
                throw err;
            }
        },
    });

    const { data: teams, refetch: refetchTeams } = useQuery({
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

    // Wire the previously-dead "Sync" button (R8-25) to a real action: re-pull
    // the joined-teams list from Microsoft Graph. Shows the spinner while in
    // flight and reports the outcome instead of being a silent no-op.
    const syncTeams = async () => {
        setSyncing(true);
        try {
            await refetchTeams();
            toast({
                title: 'Teams synced',
                description: 'Your Microsoft Teams list is up to date.',
            });
        } catch {
            toast({
                title: 'Sync failed',
                description: 'Could not sync Microsoft Teams. Please try again.',
                variant: 'destructive',
            });
        } finally {
            setSyncing(false);
        }
    };

    const connectTeams = () => {
        const clientId = import.meta.env.VITE_MICROSOFT_CLIENT_ID;
        const redirectUri = `${window.location.origin}/integrations/microsoft/callback`;
        const scope = 'Team.ReadBasic.All Team.Create User.Read';

        const authUrl = `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=${clientId}&response_type=code&redirect_uri=${redirectUri}&scope=${scope}`;
        window.location.href = authUrl;
    };

    const _createTeamForClass = useMutation({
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
                    <Box sx={{ textAlign: 'center', py: 4 }}>
                        <PeopleIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: '#6264A7' }} />
                        <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                            Connect Microsoft Teams to create class groups and sync members
                        </Box>
                        <Button onClick={connectTeams} sx={{ gap: 1 }}>
                            <OpenInNewIcon sx={{ fontSize: 16 }} />
                            Connect Microsoft Teams
                        </Button>
                    </Box>
                </CardContent>
            </Card>
        );
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Card>
                <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box>
                            <CardTitle>Microsoft Teams</CardTitle>
                            <CardDescription>Connected and active</CardDescription>
                        </Box>
                        <Badge variant="default">
                            <CheckCircleIcon sx={{ fontSize: 12 }} />
                            Connected
                        </Badge>
                    </Box>
                </CardHeader>
                <CardContent sx={{ '& > * + *': { mt: 2 } }}>
                    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                        <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
                            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Active Teams</Box>
                            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{teams?.length || 0}</Box>
                        </Box>
                        <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
                            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Assigned Users</Box>
                            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>--</Box>
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <Button
                            variant="outline"
                            onClick={() => { void syncTeams(); }}
                            sx={{ gap: 1 }}
                            disabled={syncing}
                        >
                            <RefreshIcon sx={{ fontSize: 16, animation: syncing ? `${spin} 1s linear infinite` : 'none' }} />
                            Sync Teams &amp; Members
                        </Button>
                    </Box>
                </CardContent>
            </Card>

            {teams && teams.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Your Teams</CardTitle>
                        <CardDescription>Recently accessed class teams</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            {teams.slice(0, 5).map(team => (
                                <Box key={team.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'background-color 150ms' }}>
                                    <Box>
                                        <Box component="p" sx={{ fontWeight: 500 }}>{team.displayName}</Box>
                                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{team.description || 'No description'}</Box>
                                    </Box>
                                    <Badge variant="outline">Active</Badge>
                                </Box>
                            ))}
                        </Box>
                    </CardContent>
                </Card>
            )}
        </Box>
    );
}
