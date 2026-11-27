import { useState } from "react";

import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import * as z from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { buildCourseMaterialFormData } from "@/lib/api/course-material-form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { UploadMaterialFormActions } from "./UploadMaterialFormActions";
import { useQuotaCheck, QUOTA_KEYS } from "@/hooks/useQuotaCheck";

import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";
import { fetchCoursesWithRelations } from "@/lib/api/classes";

const formSchema = z.object({
  title: z.string().min(2, "Title is required"),
  description: z.string().optional(),
  course_id: z.string().min(1, "Course is required"),
  category: z.string().min(1, "Category is required"),
  is_published: z.boolean(),
});

export type UploadMaterialFormData = z.infer<typeof formSchema>;

interface UploadMaterialDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId?: string;
}

export function UploadMaterialDialog({
  open,
  onOpenChange,
  courseId,
}: UploadMaterialDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const { checkQuota } = useQuotaCheck();

  const form = useForm<UploadMaterialFormData>({
    resolver: zodFormResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      course_id: courseId || "",
      category: "document",
      is_published: false,
    },
  });

  // The selector is an exhaustive, bounded catalogue read.
  const { data: courses } = useQuery({
    queryKey: ["courses-for-upload"],
    queryFn: () => fetchCoursesWithRelations(),
    enabled: open,
  });

  const uploadMaterialMutation = useMutation({
    mutationFn: async (values: UploadMaterialFormData) => {
      if (!selectedFile || !user || !profile) {
        throw new Error("File and user data required");
      }

      // Check storage quota (convert bytes to MB for quota check)
      const fileSizeMB = Math.ceil(selectedFile.size / (1024 * 1024));
      const quotaStatus = await checkQuota(QUOTA_KEYS.STORAGE_GB, fileSizeMB, {
        showToast: true,
        customMessage: `You don't have enough storage space. This file is ${fileSizeMB}MB. Upgrade your plan for more storage.`,
      });

      if (!quotaStatus.allowed) {
        throw new Error("Storage quota exceeded");
      }

      // One durable key per submit: the retry below reuses it, so a lost
      // success response cannot create a second material row.
      const idempotencyKey = `course-material:${crypto.randomUUID()}`;
      // Multipart POST: the server stores the bytes and mints the Storage key
      // after authorization, and purges them if the row write fails. The client
      // keeps no file record to compensate. tenant_id/uploaded_by come from the JWT.
      const formData = buildCourseMaterialFormData(selectedFile, {
        title: values.title,
        description: values.description,
        category: values.category,
        course_id: values.course_id,
        is_published: values.is_published,
      });
      const config = {
        headers: {
          "Idempotency-Key": idempotencyKey,
          "Content-Type": "multipart/form-data",
        },
      };
      try {
        // A retry with the same durable key recovers a lost success response
        // without creating a second material row.
        await backendApi.post("/course-materials", formData, config);
      } catch {
        await backendApi.post("/course-materials", formData, config);
      }
    },
    onSuccess: () => {
      // The materials list (CourseMaterialsTable via useCourseMaterials) is keyed
      // ["course_materials", tenant_id] (UNDERSCORE). The previous hyphenated key
      // invalidated nothing, so an uploaded material never appeared on /courses.
      void queryClient.invalidateQueries({ queryKey: ["course_materials"] });
      toast.success("Material uploaded successfully");
      form.reset();
      setSelectedFile(null);
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error("Failed to upload material: " + error.message);
    },
  });

  const onSubmit = (values: UploadMaterialFormData) => {
    uploadMaterialMutation.mutate(values);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Upload Course Material</DialogTitle>
          <DialogDescription>
            Upload documents, notes, or resources for students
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
                    <Input placeholder="Lecture 1: Introduction" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Brief description of the material"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <FormField
                control={form.control}
                name="course_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Course</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select course" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {courses?.flatMap((course) => {
                          if (
                            typeof course.id !== "string" ||
                            typeof course.course_code !== "string" ||
                            typeof course.course_name !== "string"
                          ) {
                            return [];
                          }
                          return [
                            <SelectItem key={course.id} value={course.id}>
                              {course.course_code} - {course.course_name}
                            </SelectItem>,
                          ];
                        })}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="lecture_notes">
                          Lecture Notes
                        </SelectItem>
                        <SelectItem value="assignment">Assignment</SelectItem>
                        <SelectItem value="reading">
                          Reading Material
                        </SelectItem>
                        <SelectItem value="reference">Reference</SelectItem>
                        <SelectItem value="slides">Slides</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

            <UploadMaterialFormActions
              control={form.control}
              selectedFile={selectedFile}
              onFileChange={setSelectedFile}
              isPending={uploadMaterialMutation.isPending}
              isChecking={false}
              onCancel={() => onOpenChange(false)}
            />
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
