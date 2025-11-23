/**
 * Offline Packs Hook
 * Manages offline content packs for low-bandwidth access
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface OfflinePack {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  description: string | null;
  course_id: string | null;
  department_id: string | null;
  class_section_id: string | null;
  term_id: string | null;
  manifest: Record<string, unknown>;
  size_bytes: number | null;
  file_count: number;
  version: number;
  is_published: boolean;
  published_at: string | null;
  download_count: number;
  created_at: string;
}

export function useOfflinePacks(classSectionId?: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: packs, isLoading } = useQuery({
    queryKey: ["offline-packs", classSectionId, profile?.tenant_id],
    queryFn: async () => {
      let query = (supabase as any)
        .from("offline_packs")
        .select("id, tenant_id, school_id, name, description, course_id, department_id, class_section_id, term_id, manifest, size_bytes, file_count, version, is_published, published_at, download_count, created_at")
        .eq("tenant_id", profile?.tenant_id ?? "")
        .eq("is_published", true)
        .order("created_at", { ascending: false });

      if (classSectionId) {
        query = query.eq("class_section_id", classSectionId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as OfflinePack[];
    },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (packData: Omit<OfflinePack, 'id' | 'created_at' | 'tenant_id' | 'download_count' | 'version'>) => {
      const { data, error } = await (supabase as any)
        .from("offline_packs")
        .insert({
          ...packData,
          tenant_id: profile?.tenant_id ?? "",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["offline-packs"] });
      toast({
        title: "Offline pack created",
        description: "Content is now available for offline download.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to create offline pack",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const downloadMutation = useMutation({
    mutationFn: async ({ packId, deviceInfo }: { packId: string; deviceInfo: Record<string, unknown> }) => {
      const { data, error } = await (supabase as any)
        .from("offline_pack_downloads")
        .insert({
          pack_id: packId,
          user_id: profile?.id ?? "",
          device_info: deviceInfo,
        })
        .select()
        .single();

      if (error) throw error;

      // Increment download count
      await (supabase as any).rpc("increment_pack_downloads", { pack_id: packId });

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["offline-packs"] });
      toast({
        title: "Download started",
        description: "Offline pack is being downloaded to your device.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Download failed",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  return {
    packs: packs || [],
    isLoading,
    createPack: createMutation.mutate,
    downloadPack: downloadMutation.mutate,
    isCreating: createMutation.isPending,
    isDownloading: downloadMutation.isPending,
  };
}
