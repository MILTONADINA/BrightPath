/**
 * Document Management API Service
 * 
 * Handles file uploads, access control, and document management
 */

import { supabase } from '@/integrations/supabase/client';

export interface Document {
    id: string;
    tenant_id: string;
    organization_id?: string | null;
    title: string;
    description?: string | null;
    document_type: 'certificate' | 'report' | 'policy' | 'medical' | 'contract' | 'invoice' | 'receipt' | 'letter' | 'other';
    file_url: string;
    file_name: string;
    file_size_bytes: number;
    mime_type: string;
    uploaded_by: string;
    folder?: string | null;
    tags?: string[] | null;
    is_public: boolean;
    access_level: 'public' | 'staff' | 'specific_users' | 'owner_only';
    related_entity_type?: string | null; // student, staff, class, etc.
    related_entity_id?: string | null;
    version: number;
    parent_document_id?: string | null;
    created_at: string;
    updated_at: string;
}

export interface DocumentAccessLog {
    id: string;
    document_id: string;
    user_id: string;
    action: 'viewed' | 'downloaded' | 'shared' | 'deleted';
    ip_address?: string | null;
    created_at: string;
}

export interface UploadDocumentInput {
    title: string;
    description?: string;
    document_type: Document['document_type'];
    file: File;
    folder?: string;
    tags?: string[];
    is_public?: boolean;
    access_level?: Document['access_level'];
    related_entity_type?: string;
    related_entity_id?: string;
    organization_id?: string;
}

export interface UpdateDocumentInput {
    title?: string;
    description?: string;
    document_type?: Document['document_type'];
    folder?: string;
    tags?: string[];
    is_public?: boolean;
    access_level?: Document['access_level'];
}

export interface DocumentListParams {
    organizationId?: string;
    documentType?: Document['document_type'];
    folder?: string;
    relatedEntityType?: string;
    relatedEntityId?: string;
    search?: string;
    tags?: string[];
    limit?: number;
    offset?: number;
}

/**
 * Upload document to storage
 */
async function uploadFileToStorage(file: File, path: string): Promise<{ url: string; error: Error | null }> {
    try {
        const { data, error } = await supabase.storage
            .from('documents')
            .upload(path, file, {
                cacheControl: '3600',
                upsert: false,
            });

        if (error) throw error;

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
            .from('documents')
            .getPublicUrl(data.path);

        return { url: publicUrl, error: null };
    } catch (error) {
        return { url: '', error: error as Error };
    }
}

/**
 * Upload document with metadata
 */
export async function uploadDocument(input: UploadDocumentInput, userId: string) {
    // Generate file path
    const timestamp = Date.now();
    const sanitizedFileName = input.file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const filePath = input.folder
        ? `${input.folder}/${timestamp}_${sanitizedFileName}`
        : `${timestamp}_${sanitizedFileName}`;

    // Upload file
    const { url, error: uploadError } = await uploadFileToStorage(input.file, filePath);

    if (uploadError) throw uploadError;

    // Create document record
    const { data, error } = await supabase
        .from('documents')
        .insert({
            title: input.title,
            description: input.description,
            document_type: input.document_type,
            file_url: url,
            file_name: input.file.name,
            file_size_bytes: input.file.size,
            mime_type: input.file.type,
            uploaded_by: userId,
            folder: input.folder,
            tags: input.tags,
            is_public: input.is_public || false,
            access_level: input.access_level || 'owner_only',
            related_entity_type: input.related_entity_type,
            related_entity_id: input.related_entity_id,
            organization_id: input.organization_id,
            version: 1,
        })
        .select()
        .single();

    if (error) throw error;

    // Log upload action
    await logDocumentAccess(data.id, userId, 'viewed');

    return data as Document;
}

/**
 * Update document metadata
 */
export async function updateDocument(id: string, input: UpdateDocumentInput) {
    const { data, error } = await supabase
        .from('documents')
        .update(input)
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data as Document;
}

/**
 * Delete document
 */
export async function deleteDocument(id: string, userId: string) {
    // Get document to delete file from storage
    const { data: doc } = await supabase
        .from('documents')
        .select('file_url')
        .eq('id', id)
        .single();

    if (doc) {
        // Extract path from URL
        const url = new URL(doc.file_url);
        const pathMatch = url.pathname.match(/\/documents\/(.+)$/);
        if (pathMatch) {
            await supabase.storage
                .from('documents')
                .remove([pathMatch[1]]);
        }
    }

    // Log deletion
    await logDocumentAccess(id, userId, 'deleted');

    // Delete document record
    const { error } = await supabase
        .from('documents')
        .delete()
        .eq('id', id);

    if (error) throw error;
}

/**
 * Fetch documents with filters
 */
export async function fetchDocuments(params: DocumentListParams = {}) {
    let query = supabase
        .from('documents')
        .select(`
      *,
      uploader:users!documents_uploaded_by_fkey (
        id,
        email,
        profiles (
          full_name
        )
      )
    `)
        .order('created_at', { ascending: false });

    if (params.organizationId) {
        query = query.eq('organization_id', params.organizationId);
    }

    if (params.documentType) {
        query = query.eq('document_type', params.documentType);
    }

    if (params.folder) {
        query = query.eq('folder', params.folder);
    }

    if (params.relatedEntityType) {
        query = query.eq('related_entity_type', params.relatedEntityType);
    }

    if (params.relatedEntityId) {
        query = query.eq('related_entity_id', params.relatedEntityId);
    }

    if (params.search) {
        query = query.or(`title.ilike.%${params.search}%,description.ilike.%${params.search}%`);
    }

    if (params.tags && params.tags.length > 0) {
        query = query.contains('tags', params.tags);
    }

    if (params.limit) {
        query = query.limit(params.limit);
    }

    if (params.offset) {
        query = query.range(params.offset, params.offset + (params.limit || 50) - 1);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data as Document[];
}

/**
 * Fetch document by ID
 */
export async function fetchDocumentById(id: string) {
    const { data, error } = await supabase
        .from('documents')
        .select(`
      *,
      uploader:users!documents_uploaded_by_fkey (
        id,
        email,
        profiles (
          full_name
        )
      )
    `)
        .eq('id', id)
        .single();

    if (error) throw error;
    return data;
}

/**
 * Log document access
 */
export async function logDocumentAccess(
    documentId: string,
    userId: string,
    action: DocumentAccessLog['action'],
    ipAddress?: string
) {
    const { error } = await supabase
        .from('document_access_logs')
        .insert({
            document_id: documentId,
            user_id: userId,
            action,
            ip_address: ipAddress,
        });

    if (error) console.error('Failed to log document access:', error);
}

/**
 * Download document (tracks access)
 */
export async function downloadDocument(id: string, userId: string) {
    const doc = await fetchDocumentById(id);

    // Log download
    await logDocumentAccess(id, userId, 'downloaded');

    return doc.file_url;
}

/**
 * Get document access logs
 */
export async function getDocumentAccessLogs(documentId: string) {
    const { data, error } = await supabase
        .from('document_access_logs')
        .select(`
      *,
      user:users (
        id,
        email,
        profiles (
          full_name
        )
      )
    `)
        .eq('document_id', documentId)
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
}

/**
 * Get folders list
 */
export async function getDocumentFolders(organizationId?: string) {
    let query = supabase
        .from('documents')
        .select('folder')
        .not('folder', 'is', null);

    if (organizationId) {
        query = query.eq('organization_id', organizationId);
    }

    const { data, error } = await query;

    if (error) throw error;

    // Get unique folders
    const folders = Array.from(new Set(data?.map(d => d.folder) || []));
    return folders.filter(Boolean) as string[];
}
