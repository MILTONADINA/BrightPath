/**
 * Communication API Service
 * 
 * Handles messaging, announcements, and notifications
 */

import { supabase } from '@/integrations/supabase/client';

export interface Message {
    id: string;
    tenant_id: string;
    sender_id: string;
    subject: string;
    body: string;
    parent_message_id?: string | null;
    sent_at: string;
    created_at: string;
}

export interface MessageRecipient {
    id: string;
    message_id: string;
    recipient_id: string;
    read_at?: string | null;
    deleted_at?: string | null;
    created_at: string;
}

export interface Announcement {
    id: string;
    tenant_id: string;
    title: string;
    content: string;
    author_id: string;
    target_audience: 'all' | 'all_parents' | 'all_staff' | 'all_students' | 'specific_grade' | 'specific_class' | 'custom';
    target_grade_id?: string | null;
    target_class_id?: string | null;
    priority: 'low' | 'normal' | 'high' | 'urgent';
    publish_at: string;
    expires_at?: string | null;
    is_published: boolean;
    channels: string[]; // in_app, sms, email, push
    created_at: string;
    updated_at: string;
}

export interface Notification {
    id: string;
    tenant_id?: string | null;
    user_id: string;
    title: string;
    message: string;
    type: 'info' | 'success' | 'warning' | 'error' | 'announcement' | 'payment' | 'grade' | 'attendance';
    link_url?: string | null;
    read_at?: string | null;
    created_at: string;
}

export interface SendMessageInput {
    recipient_ids: string[];
    subject: string;
    body: string;
    parent_message_id?: string;
}

export interface CreateAnnouncementInput {
    title: string;
    content: string;
    target_audience: Announcement['target_audience'];
    target_grade_id?: string;
    target_class_id?: string;
    priority?: Announcement['priority'];
    publish_at?: string;
    expires_at?: string;
    channels?: string[];
}

/**
 * Send a message to multiple recipients
 */
export async function sendMessage(input: SendMessageInput, senderId: string) {
    // Create message
    const { data: message, error: messageError } = await supabase
        .from('messages')
        .insert({
            sender_id: senderId,
            subject: input.subject,
            body: input.body,
            parent_message_id: input.parent_message_id,
            sent_at: new Date().toISOString(),
        })
        .select()
        .single();

    if (messageError) throw messageError;

    // Create message recipients
    const { data: recipients, error: recipientsError } = await supabase
        .from('message_recipients')
        .insert(
            input.recipient_ids.map(recipientId => ({
                message_id: message.id,
                recipient_id: recipientId,
            }))
        )
        .select();

    if (recipientsError) throw recipientsError;

    return { message, recipients };
}

/**
 * Fetch inbox messages for a user
 */
export async function fetchInbox(userId: string, limit = 50) {
    const { data, error } = await supabase
        .from('message_recipients')
        .select(`
      *,
      messages (
        *,
        sender:users!messages_sender_id_fkey (
          id,
          email,
          profiles (
            full_name,
            avatar_url
          )
        )
      )
    `)
        .eq('recipient_id', userId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(limit);

    if (error) throw error;
    return data;
}

/**
 * Fetch sent messages by a user
 */
export async function fetchSentMessages(userId: string, limit = 50) {
    const { data, error } = await supabase
        .from('messages')
        .select(`
      *,
      message_recipients (
        recipient:users!message_recipients_recipient_id_fkey (
          id,
          email,
          profiles (
            full_name
          )
        ),
        read_at
      )
    `)
        .eq('sender_id', userId)
        .order('sent_at', { ascending: false })
        .limit(limit);

    if (error) throw error;
    return data;
}

/**
 * Mark message as read
 */
export async function markMessageRead(recipientRecordId: string) {
    const { error } = await supabase
        .from('message_recipients')
        .update({ read_at: new Date().toISOString() })
        .eq('id', recipientRecordId);

    if (error) throw error;
}

/**
 * Delete message (soft delete)
 */
export async function deleteMessage(recipientRecordId: string) {
    const { error } = await supabase
        .from('message_recipients')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', recipientRecordId);

    if (error) throw error;
}

/**
 * Create announcement
 */
export async function createAnnouncement(input: CreateAnnouncementInput, authorId: string) {
    const { data, error } = await supabase
        .from('announcements')
        .insert({
            author_id: authorId,
            title: input.title,
            content: input.content,
            target_audience: input.target_audience,
            target_grade_id: input.target_grade_id,
            target_class_id: input.target_class_id,
            priority: input.priority || 'normal',
            publish_at: input.publish_at || new Date().toISOString(),
            expires_at: input.expires_at,
            channels: input.channels || ['in_app'],
            is_published: true,
        })
        .select()
        .single();

    if (error) throw error;
    return data as Announcement;
}

/**
 * Fetch announcements
 */
export async function fetchAnnouncements(params: {
    targetAudience?: string[];
    isPublished?: boolean;
    limit?: number;
} = {}) {
    let query = supabase
        .from('announcements')
        .select(`
      *,
      author:users!announcements_author_id_fkey (
        id,
        email,
        profiles (
          full_name,
          avatar_url
        )
      )
    `)
        .order('publish_at', { ascending: false });

    if (params.targetAudience) {
        query = query.in('target_audience', params.targetAudience);
    }

    if (params.isPublished !== undefined) {
        query = query.eq('is_published', params.isPublished);
    }

    if (params.limit) {
        query = query.limit(params.limit);
    }

    // Only show non-expired announcements
    query = query.or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

    const { data, error } = await query;

    if (error) throw error;
    return data as Announcement[];
}

/**
 * Update announcement
 */
export async function updateAnnouncement(id: string, input: Partial<CreateAnnouncementInput>) {
    const { data, error } = await supabase
        .from('announcements')
        .update(input)
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data as Announcement;
}

/**
 * Delete announcement
 */
export async function deleteAnnouncement(id: string) {
    const { error } = await supabase
        .from('announcements')
        .delete()
        .eq('id', id);

    if (error) throw error;
}

/**
 * Fetch user notifications
 */
export async function fetchNotifications(userId: string, limit = 50) {
    const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);

    if (error) throw error;
    return data as Notification[];
}

/**
 * Mark notification as read
 */
export async function markNotificationRead(id: string) {
    const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', id);

    if (error) throw error;
}

/**
 * Mark all notifications as read
 */
export async function markAllNotificationsRead(userId: string) {
    const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', userId)
        .is('read_at', null);

    if (error) throw error;
}

/**
 * Create notification
 */
export async function createNotification(input: Omit<Notification, 'id' | 'created_at'>) {
    const { data, error } = await supabase
        .from('notifications')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as Notification;
}

/**
 * Get unread notification count
 */
export async function getUnreadNotificationCount(userId: string) {
    const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .is('read_at', null);

    if (error) throw error;
    return count || 0;
}
