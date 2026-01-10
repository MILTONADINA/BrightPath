import { useState } from 'react';
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PeopleIcon from "@mui/icons-material/People";
import VideocamIcon from "@mui/icons-material/Videocam";
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/useToast';

interface ZoomMeeting {
    id: string;
    topic: string;
    start_time: string;
    duration: number;
    join_url: string;
    status: string;
}

export function ZoomIntegration() {
    const [creating, setCreating] = useState(false);
    const { toast } = useToast();

    const { data: integration } = useQuery({
        queryKey: ['zoom-integration'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('integrations')
                .select('access_token')
                .eq('provider', 'zoom')
                .single();

            if (error && error.code !== 'PGRST116') throw error;
            return data;
        },
    });

    const { data: meetings } = useQuery({
        queryKey: ['zoom-meetings'],
        queryFn: async () => {
            if (!integration?.access_token) return [];

            const response = await fetch('https://api.zoom.us/v2/users/me/meetings', {
                headers: {
                    'Authorization': `Bearer ${integration.access_token}`,
                },
            });

            if (!response.ok) return [];
            const data = await response.json();
            return data.meetings as ZoomMeeting[];
        },
        enabled: !!integration?.access_token,
    });

    const connectZoom = () => {
        const clientId = import.meta.env.VITE_ZOOM_CLIENT_ID;
        const redirectUri = `${window.location.origin}/integrations/zoom/callback`;

        const authUrl = `https://zoom.us/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${redirectUri}`;
        window.location.href = authUrl;
    };

    const createMeeting = useMutation({
        mutationFn: async (data: { topic: string; start_time: string; duration: number }) => {
            const response = await fetch('https://api.zoom.us/v2/users/me/meetings', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${integration?.access_token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    topic: data.topic,
                    type: 2, // Scheduled meeting
                    start_time: data.start_time,
                    duration: data.duration,
                    settings: {
                        host_video: true,
                        participant_video: true,
                        join_before_host: false,
                        mute_upon_entry: true,
                        waiting_room: true,
                    },
                }),
            });

            if (!response.ok) throw new Error('Failed to create meeting');
            return response.json();
        },
        onSuccess: () => {
            toast({
                title: 'Meeting created',
                description: 'Zoom meeting has been scheduled successfully.',
            });
        },
    });

    if (!integration) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Zoom Integration</CardTitle>
                    <CardDescription>Schedule and manage virtual classes via Zoom</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="text-center py-8">
                        <VideocamIcon className="h-16 w-16 mx-auto mb-4 text-[#2D8CFF]" />
                        <p className="text-muted-foreground mb-4">
                            Connect Zoom to schedule virtual classes and meetings
                        </p>
                        <Button onClick={connectZoom} className="gap-2">
                            <OpenInNewIcon className="h-4 w-4" />
                            Connect Zoom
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
                            <CardTitle>Zoom</CardTitle>
                            <CardDescription>Connected and ready</CardDescription>
                        </div>
                        <Badge variant="default">Connected</Badge>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-4 md:grid-cols-3">
                        <div className="flex items-center gap-3 p-4 border rounded-lg">
                            <CalendarTodayIcon className="h-8 w-8 text-primary" />
                            <div>
                                <p className="text-2xl font-bold">{meetings?.length || 0}</p>
                                <p className="text-sm text-muted-foreground">Scheduled</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 p-4 border rounded-lg">
                            <PeopleIcon className="h-8 w-8 text-primary" />
                            <div>
                                <p className="text-2xl font-bold">0</p>
                                <p className="text-sm text-muted-foreground">Active Now</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 p-4 border rounded-lg">
                            <VideocamIcon className="h-8 w-8 text-primary" />
                            <div>
                                <p className="text-2xl font-bold">0</p>
                                <p className="text-sm text-muted-foreground">Recordings</p>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {meetings && meetings.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Upcoming Meetings</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-3">
                            {meetings.slice(0, 5).map((meeting) => (
                                <div key={meeting.id} className="flex items-center justify-between p-3 border rounded-lg">
                                    <div>
                                        <p className="font-medium">{meeting.topic}</p>
                                        <p className="text-sm text-muted-foreground">
                                            {new Date(meeting.start_time).toLocaleString()} • {meeting.duration} min
                                        </p>
                                    </div>
                                    <Button variant="outline" size="sm" asChild>
                                        <a href={meeting.join_url} target="_blank" rel="noopener noreferrer">
                                            Join
                                        </a>
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
