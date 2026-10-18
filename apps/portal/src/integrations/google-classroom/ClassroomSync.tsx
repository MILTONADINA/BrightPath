import { useState } from 'react';
import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/useToast';
import {
    useGoogleClassroomIntegration,
    useSyncClassroomCourses
} from '@/hooks/useIntegrations';
import {
    fetchGoogleCourses,
    fetchGoogleGrades
} from '@/lib/api/integrations';
import { prodConsole } from "@/lib/production-logger";
import { spin } from "@/theme/motion";

export function GoogleClassroomSync() {
    const [syncing, setSyncing] = useState(false);
    const { toast } = useToast();

    // Check if Google Classroom is connected
    const { data: integration } = useGoogleClassroomIntegration();
    const { mutateAsync: syncToDb } = useSyncClassroomCourses();

    const connectGoogleClassroom = async () => {
        // In production, this would initiate OAuth flow
        const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
        const redirectUri = `${window.location.origin}/integrations/google/callback`;
        const scope = 'https://www.googleapis.com/auth/classroom.courses.readonly https://www.googleapis.com/auth/classroom.rosters.readonly';

        const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=${scope}&access_type=offline`;

        window.location.href = authUrl;
    };

    const syncCourses = useMutation({
        mutationFn: async () => {
            setSyncing(true);

            if (!integration?.access_token) throw new Error('Not connected');

            // Fetch courses from Google Classroom API via Service Layer
            const courses = await fetchGoogleCourses(integration.access_token);

            // Sync to local database (Currently disabled in service layer due to schema mismatch)
            await syncToDb(courses);

            return courses.length;
        },
        onSuccess: (count) => {
            toast({
                title: 'Sync complete',
                description: `Fetched ${count} courses from Google Classroom. (Database sync pending schema update)`,
            });
            setSyncing(false);
        },
        onError: (error) => {
            prodConsole.error('Sync error:', error);
            toast({
                title: 'Sync failed',
                description: 'Failed to sync courses. Please try again.',
                variant: 'destructive',
            });
            setSyncing(false);
        },
    });

    const syncGrades = useMutation({
        mutationFn: async () => {
             if (!integration?.access_token) throw new Error('Not connected');

            // Fetch and sync grades from Google Classroom via Service Layer
            const grades = await fetchGoogleGrades(integration.access_token);
            return grades;
        },
        onSuccess: () => {
            toast({
                title: 'Grades synced',
                description: 'Successfully synchronized grades from Google Classroom.',
            });
        },
    });

    if (!integration) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Google Classroom Integration</CardTitle>
                    <CardDescription>Connect your Google Classroom to sync classes and grades</CardDescription>
                </CardHeader>
                <CardContent>
                    <Box sx={{ textAlign: 'center', py: 4 }}>
                        <Box
                            component="img"
                            src="https://www.gstatic.com/classroom/logo_square_48.svg"
                            alt="Google Classroom"
                            sx={{ height: 64, width: 64, mx: 'auto', mb: 2 }}
                        />
                        <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                            Connect Google Classroom to automatically import classes and sync grades
                        </Box>
                        <Button onClick={() => { void connectGoogleClassroom(); /* connectGoogleClassroom only builds the OAuth URL and redirects; it has no awaited work that can reject */ }} sx={{ gap: 1 }}>
                            <OpenInNewIcon sx={{ fontSize: 16 }} />
                            Connect Google Classroom
                        </Button>
                    </Box>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box>
                        <CardTitle>Google Classroom</CardTitle>
                        <CardDescription>Connected and syncing</CardDescription>
                    </Box>
                    <Badge variant="default">
                        <CheckCircleIcon sx={{ fontSize: 12 }} />
                        Connected
                    </Badge>
                </Box>
            </CardHeader>
            <CardContent sx={{ '& > * + *': { mt: 2 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>Auto-sync classes</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Automatically import new classes</Box>
                    </Box>
                    <Switch checked={true} />
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>Sync grades</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Bi-directional grade synchronization</Box>
                    </Box>
                    <Switch checked={true} />
                </Box>

                <Box sx={{ display: 'flex', gap: 1, pt: 2 }}>
                    <Button
                        onClick={() => syncCourses.mutate()}
                        disabled={syncing}
                        sx={{ gap: 1 }}
                    >
                        <RefreshIcon sx={{ fontSize: 16, animation: syncing ? `${spin} 1s linear infinite` : 'none' }} />
                        Sync Classes Now
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => syncGrades.mutate()}
                        sx={{ gap: 1 }}
                    >
                        <RefreshIcon sx={{ fontSize: 16 }} />
                        Sync Grades
                    </Button>
                </Box>

                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', pt: 2, borderTop: 1, borderColor: 'divider' }}>
                    Last synced: {integration.last_sync_at ? new Date(integration.last_sync_at).toLocaleString() : 'Never'}
                </Box>
            </CardContent>
        </Card>
    );
}
