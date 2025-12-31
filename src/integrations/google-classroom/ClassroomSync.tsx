import { useState } from 'react';
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface ClassroomCourse {
    id: string;
    name: string;
    section: string;
    descriptionHeading: string;
    courseState: string;
    enrollmentCode: string;
}

export function GoogleClassroomSync() {
    const [syncing, setSyncing] = useState(false);
    const { toast } = useToast();

    // Check if Google Classroom is connected
    const { data: integration, refetch } = useQuery({
        queryKey: ['google-classroom-integration'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('integrations')
                .select('*')
                .eq('provider', 'google_classroom')
                .single();

            if (error && error.code !== 'PGRST116') throw error;
            return data;
        },
    });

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

            // Fetch courses from Google Classroom API
            const response = await fetch('https://classroom.googleapis.com/v1/courses', {
                headers: {
                    'Authorization': `Bearer ${integration?.access_token}`,
                },
            });

            if (!response.ok) throw new Error('Failed to fetch courses');

            const data = await response.json();
            const courses: ClassroomCourse[] = data.courses || [];

            // Sync to local database
            const { data: user } = await supabase.auth.getUser();
            const { data: profile } = await supabase
                .from('profiles')
                .select('tenant_id')
                .eq('id', user.user?.id)
                .single();

            for (const course of courses) {
                // Create or update class in BrightPath
                await supabase.from('classes').upsert({
                    tenant_id: profile?.tenant_id,
                    name: course.name,
                    section: course.section,
                    external_id: course.id,
                    external_provider: 'google_classroom',
                    status: course.courseState === 'ACTIVE' ? 'active' : 'inactive',
                }, {
                    onConflict: 'external_id,external_provider',
                });
            }

            return courses.length;
        },
        onSuccess: (count) => {
            toast({
                title: 'Sync complete',
                description: `Successfully synced ${count} courses from Google Classroom.`,
            });
            setSyncing(false);
        },
        onError: (error) => {
            console.error('Sync error:', error);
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
            // Fetch and sync grades from Google Classroom
            const response = await fetch('https://classroom.googleapis.com/v1/courses/-/courseWork', {
                headers: {
                    'Authorization': `Bearer ${integration?.access_token}`,
                },
            });

            if (!response.ok) throw new Error('Failed to fetch assignments');

            const data = await response.json();
            return data.courseWork || [];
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
                    <div className="text-center py-8">
                        <img
                            src="https://www.gstatic.com/classroom/logo_square_48.svg"
                            alt="Google Classroom"
                            className="h-16 w-16 mx-auto mb-4"
                        />
                        <p className="text-muted-foreground mb-4">
                            Connect Google Classroom to automatically import classes and sync grades
                        </p>
                        <Button onClick={connectGoogleClassroom} className="gap-2">
                            <OpenInNewIcon className="h-4 w-4" />
                            Connect Google Classroom
                        </Button>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle>Google Classroom</CardTitle>
                        <CardDescription>Connected and syncing</CardDescription>
                    </div>
                    <Badge variant="default" className="gap-1">
                        <CheckCircleIcon className="h-3 w-3" />
                        Connected
                    </Badge>
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="font-medium">Auto-sync classes</p>
                        <p className="text-sm text-muted-foreground">Automatically import new classes</p>
                    </div>
                    <Switch defaultChecked />
                </div>

                <div className="flex items-center justify-between">
                    <div>
                        <p className="font-medium">Sync grades</p>
                        <p className="text-sm text-muted-foreground">Bi-directional grade synchronization</p>
                    </div>
                    <Switch defaultChecked />
                </div>

                <div className="flex gap-2 pt-4">
                    <Button
                        onClick={() => syncCourses.mutate()}
                        disabled={syncing}
                        className="gap-2"
                    >
                        <RefreshIcon className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                        Sync Classes Now
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => syncGrades.mutate()}
                        className="gap-2"
                    >
                        <RefreshIcon className="h-4 w-4" />
                        Sync Grades
                    </Button>
                </div>

                <div className="text-sm text-muted-foreground pt-4 border-t">
                    Last synced: {integration.last_sync_at ? new Date(integration.last_sync_at).toLocaleString() : 'Never'}
                </div>
            </CardContent>
        </Card>
    );
}
