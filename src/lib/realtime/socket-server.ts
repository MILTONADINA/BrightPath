/**
 * Socket.io Real-time Server
 * 
 * Provides real-time features:
 * - Live notifications
 * - Attendance updates
 * - Message delivery
 * - Online presence
 */

import { Server as SocketIOServer } from 'socket.io';
import { createServer } from 'http';
import { supabase } from './supabase-client';

interface UserSocket {
    userId: string;
    organizationId: string;
    role: string;
}

interface Announcement {
    title: string;
    message: string;
    type?: string;
    [key: string]: unknown;
}

interface Notification {
    title: string;
    message: string;
    type?: string;
    [key: string]: unknown;
}

export class RealtimeServer {
    private io: SocketIOServer;
    private userSockets: Map<string, UserSocket> = new Map();

    constructor(httpServer: ReturnType<typeof createServer>) {
        this.io = new SocketIOServer(httpServer, {
            cors: {
                origin: process.env.VITE_APP_URL || 'http://localhost:5173',
                credentials: true,
            },
        });

        this.setupEventHandlers();
    }

    private setupEventHandlers() {
        this.io.on('connection', (socket) => {
            // Client connected - socket.id available for debugging

            // Authenticate user
            socket.on('authenticate', async (data: { userId: string; token: string }) => {
                try {
                    // Verify JWT token
                    const { data: user, error } = await supabase.auth.getUser(data.token);

                    if (error || !user) {
                        socket.emit('auth_error', { message: 'Invalid token' });
                        socket.disconnect();
                        return;
                    }

                    // Get user's organization
                    const { data: userOrg } = await supabase
                        .from('user_organizations')
                        .select('organization_id, role')
                        .eq('user_id', data.userId)
                        .single();

                    if (!userOrg) {
                        socket.emit('auth_error', { message: 'No organization found' });
                        return;
                    }

                    // Store user socket info
                    this.userSockets.set(socket.id, {
                        userId: data.userId,
                        organizationId: userOrg.organization_id,
                        role: userOrg.role,
                    });

                    // Join organization room
                    socket.join(`org:${userOrg.organization_id}`);
                    socket.join(`user:${data.userId}`);

                    socket.emit('authenticated', { userId: data.userId });

                    // Broadcast user online status
                    this.io
                        .to(`org:${userOrg.organization_id}`)
                        .emit('user_online', { userId: data.userId });

                    // User authenticated and joined organization room
                } catch (error) {
                    console.error('Socket authentication error:', error);
                    socket.emit('auth_error', { message: 'Authentication failed' });
                }
            });

            // Handle new message
            socket.on('send_message', async (data: {
                recipientId: string;
                subject: string;
                message: string;
            }) => {
                const userInfo = this.userSockets.get(socket.id);
                if (!userInfo) return;

                try {
                    // Save message to database
                    const { data: message } = await supabase
                        .from('messages')
                        .insert({
                            sender_id: userInfo.userId,
                            subject: data.subject,
                            body: data.message,
                        })
                        .select()
                        .single();

                    // Create recipient record
                    await supabase.from('message_recipients').insert({
                        message_id: message.id,
                        recipient_id: data.recipientId,
                    });

                    // Emit to recipient if online
                    this.io.to(`user:${data.recipientId}`).emit('new_message', {
                        id: message.id,
                        from: userInfo.userId,
                        subject: data.subject,
                        message: data.message,
                        timestamp: message.created_at,
                    });

                    // Confirm to sender
                    socket.emit('message_sent', { messageId: message.id });

                    // Message sent successfully
                } catch (error) {
                    console.error('Error sending message:', error);
                    socket.emit('send_error', { message: 'Failed to send message' });
                }
            });

            // Handle attendance update
            socket.on('attendance_marked', async (data: {
                classId: string;
                date: string;
                studentIds: string[];
            }) => {
                const userInfo = this.userSockets.get(socket.id);
                if (!userInfo) return;

                // Broadcast to organization
                this.io.to(`org:${userInfo.organizationId}`).emit('attendance_updated', {
                    classId: data.classId,
                    date: data.date,
                    markedBy: userInfo.userId,
                    timestamp: new Date().toISOString(),
                });

                // Attendance marked successfully
            });

            // Handle notification
            socket.on('send_notification', async (data: {
                targetUsers?: string[];
                targetRole?: string;
                title: string;
                message: string;
                type: string;
            }) => {
                const userInfo = this.userSockets.get(socket.id);
                if (!userInfo) return;

                const notification = {
                    title: data.title,
                    message: data.message,
                    type: data.type,
                    from: userInfo.userId,
                    timestamp: new Date().toISOString(),
                };

                if (data.targetUsers) {
                    // Send to specific users
                    data.targetUsers.forEach(userId => {
                        this.io.to(`user:${userId}`).emit('notification', notification);
                    });
                } else if (data.targetRole) {
                    // Send to all users with specific role in organization
                    this.io.to(`org:${userInfo.organizationId}`).emit('notification', {
                        ...notification,
                        targetRole: data.targetRole,
                    });
                }

                // Notification sent successfully
            });

            // Handle typing indicator
            socket.on('typing_start', (data: { recipientId: string }) => {
                const userInfo = this.userSockets.get(socket.id);
                if (!userInfo) return;

                this.io.to(`user:${data.recipientId}`).emit('user_typing', {
                    userId: userInfo.userId,
                });
            });

            socket.on('typing_stop', (data: { recipientId: string }) => {
                const userInfo = this.userSockets.get(socket.id);
                if (!userInfo) return;

                this.io.to(`user:${data.recipientId}`).emit('user_stopped_typing', {
                    userId: userInfo.userId,
                });
            });

            // Handle disconnect
            socket.on('disconnect', () => {
                const userInfo = this.userSockets.get(socket.id);

                if (userInfo) {
                    // Broadcast user offline status
                    this.io
                        .to(`org:${userInfo.organizationId}`)
                        .emit('user_offline', { userId: userInfo.userId });

                    this.userSockets.delete(socket.id);
                    // User disconnected and cleaned up
                }
                // Client disconnected - no user info available
            });
        });
    }

    /**
     * Broadcast system-wide announcement
     */
    broadcastAnnouncement(organizationId: string, announcement: Announcement) {
        this.io.to(`org:${organizationId}`).emit('announcement', announcement);
    }

    /**
     * Get online users in organization
     */
    getOnlineUsers(organizationId: string): string[] {
        const onlineUsers: string[] = [];

        this.userSockets.forEach((userInfo, socketId) => {
            if (userInfo.organizationId === organizationId) {
                onlineUsers.push(userInfo.userId);
            }
        });

        return onlineUsers;
    }

    /**
     * Send notification to specific user
     */
    sendNotificationToUser(userId: string, notification: Notification) {
        this.io.to(`user:${userId}`).emit('notification', notification);
    }
}

// Export for use in Express app
export function setupRealtimeServer(httpServer: ReturnType<typeof createServer>): RealtimeServer {
    return new RealtimeServer(httpServer);
}
