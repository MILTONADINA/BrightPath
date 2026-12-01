/**
 * Share Resource Dialog
 * Create a shared resource (with an optional file upload) and publish it to the
 * organization. Persists via the backend POST /library/resources endpoint
 * through the useSharedResources hook (tenant resolved server-side from the JWT).
 */

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import * as z from "zod";
import Box from "@mui/material/Box";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSharedResources } from "@/hooks/useSharedResources";
import { useAuth } from "@/contexts/AuthContext";
import { uploadThroughReservation } from "@/lib/api/file-reservation";
import { portalFileUploadsInBuild } from "@/lib/files/portal-upload-gate";
import { toast } from "sonner";

const RESOURCE_TYPES = [
  { value: "course_material", label: "Course Material" },
  { value: "assessment", label: "Assessment" },
  { value: "lesson_plan", label: "Lesson Plan" },
  { value: "policy", label: "Policy" },
  { value: "template", label: "Template" },
] as const;

const schema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  resource_type: z.string().min(1, "Type is required"),
  description: z.string().max(2000).optional(),
  tags: z.string().max(500).optional(),
  is_published: z.boolean(),
});

type FormData = z.infer<typeof schema>;

interface ShareResourceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShareResourceDialog({ open, onOpenChange }: ShareResourceDialogProps) {
  const { profile } = useAuth();
  const { createResource, isCreating } = useSharedResources();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const form = useForm<FormData>({
    resolver: zodFormResolver(schema),
    defaultValues: { title: "", resource_type: "course_material", description: "", tags: "", is_published: false },
  });

  const close = () => {
    form.reset();
    setFile(null);
    onOpenChange(false);
  };

  const onSubmit = async (data: FormData) => {
    const tags = (data.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    // Feature 26 FR-012: the server-issued reservation selects the object; the
    // resource keeps only the non-authorizing file id, never a path or URL.
    let fileIds: string[] | undefined;

    if (file) {
      try {
        setUploading(true);
        const uploaded = await uploadThroughReservation(file, {
          category: "document",
          organizationId: profile?.organization_id ?? undefined,
        });
        fileIds = [uploaded.id];
      } catch {
        toast.error("Failed to upload file");
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    createResource(
      {
        organization_id: profile?.organization_id ?? undefined,
        resource_type: data.resource_type,
        title: data.title,
        description: data.description || null,
        ...(fileIds ? { content: { file_ids: fileIds } } : {}),
        tags,
        is_published: data.is_published,
      },
      { onSuccess: close },
    );
  };

  const busy = isCreating || uploading;

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(o) : close())}>
      <DialogContent sx={{ maxWidth: 'md' }}>
        <DialogHeader>
          <DialogTitle>Share a Resource</DialogTitle>
          <DialogDescription>
            Share course materials, assessments, or templates with your organization.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Box component="form" onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Resource title" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="resource_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {RESOURCE_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="What is this resource about?" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="tags"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tags (comma-separated)</FormLabel>
                  <FormControl>
                    <Input placeholder="biology, form4" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {portalFileUploadsInBuild() && (
              <FormItem>
                <FormLabel>File (optional)</FormLabel>
                <FormControl>
                  <Input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                </FormControl>
              </FormItem>
            )}

            <FormField
              control={form.control}
              name="is_published"
              render={({ field }) => (
                <FormItem sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <FormLabel>Publish immediately</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, pt: 2 }}>
              <Button type="button" variant="outline" onClick={close}>Cancel</Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Sharing..." : "Share Resource"}
              </Button>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
