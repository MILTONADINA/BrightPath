import { useState } from 'react';
import Box from "@mui/material/Box";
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
import { backendApi } from '@/lib/api/backendApi';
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
            try {
                // TODO: Create backend endpoint GET /integrations/provider/zoom
                const { data } = await backendApi.get<{ access_token: string }>('/integrations/provider/zoom');
                return data;
            } catch (err) {
                const status = (err as { response?: { status?: number } })?.response?.status;
                if (status === 404) return null;
                throw err;
            }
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
                    <Box sx={{ textAlign: 'center', py: 4 }}>
                        <VideocamIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: '#2D8CFF' }} />
                        <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                            Connect Zoom to schedule virtual classes and meetings
                        </Box>
                        <Button onClick={connectZoom} className="gap-2">
                            <OpenInNewIcon className="h-4 w-4" />
                            Connect Zoom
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
                            <CardTitle>Zoom</CardTitle>
                            <CardDescription>Connected and ready</CardDescription>
                        </Box>
                        <Badge variant="default">Connected</Badge>
                    </Box>
                </CardHeader>
                <CardContent>
                    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                            <CalendarTodayIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                            <Box>
                                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{meetings?.length || 0}</Box>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Scheduled</Box>
                            </Box>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                            <PeopleIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                            <Box>
                                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>0</Box>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Active Now</Box>
                            </Box>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                            <VideocamIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                            <Box>
                                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>0</Box>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Recordings</Box>
                            </Box>
                        </Box>
                    </Box>
                </CardContent>
            </Card>

            {meetings && meetings.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Upcoming Meetings</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                            {meetings.slice(0, 5).map((meeting) => (
                                <Box key={meeting.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                                    <Box>
                                        <Box component="p" sx={{ fontWeight: 500 }}>{meeting.topic}</Box>
                                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                            {new Date(meeting.start_time).toLocaleString()} • {meeting.duration} min
                                        </Box>
                                    </Box>
                                    <Button variant="outline" size="sm" asChild>
                                        <a href={meeting.join_url} target="_blank" rel="noopener noreferrer">
                                            Join
                                        </a>
                                    </Button>
                                </Box>
                            ))}
                        </Box>
                    </CardContent>
                </Card>
            )}
        </Box>
    );
}
