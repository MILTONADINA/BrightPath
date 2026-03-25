import { useState } from "react";
import UploadIcon from "@mui/icons-material/Upload";
import WarningIcon from "@mui/icons-material/Warning";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { uploadCourseMaterial } from "@/lib/services/storageService";
import { backendApi } from "@/lib/backend-api";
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
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useQuotaCheck, QUOTA_KEYS } from "@/hooks/useQuotaCheck";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";

const formSchema = z.object({
  title: z.string().min(2, "Title is required"),
  description: z.string().optional(),
  course_id: z.string().min(1, "Course is required"),
  category: z.string().min(1, "Category is required"),
  is_published: z.boolean(),
});

type FormData = z.infer<typeof formSchema>;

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

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      course_id: courseId || "",
      category: "document",
      is_published: false,
    },
  });

  // Fetch courses for dropdown using backendApi
  const { data: courses } = useQuery({
    queryKey: ["courses-for-upload"],
    queryFn: async () => {
      const response = await backendApi.get("/courses", {
        params: { select: "id,name,code" }
      });
      return response.data;
    },
    enabled: open,
  });

  const uploadMutation = useMutation({
    mutationFn: async (values: FormData) => {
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

      // Upload file to storage using storageService
      const { filePath } = await uploadCourseMaterial(profile.tenant_id, selectedFile);

      // Insert material record via backend API
      await backendApi.post("/course-materials", {
        tenant_id: profile.tenant_id,
        title: values.title,
        description: values.description || null,
        course_id: values.course_id,
        category: values.category,
        file_name: selectedFile.name,
        file_path: filePath,
        file_type: selectedFile.type,
        file_size: selectedFile.size,
        is_published: values.is_published,
        uploaded_by: user.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["course-materials"] });
      toast.success("Material uploaded successfully");
      form.reset();
      setSelectedFile(null);
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error("Failed to upload material: " + error.message);
    },
  });

  const onSubmit = (values: FormData) => {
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
          <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
                        {courses?.map((course) => (
                          <SelectItem key={course.id} value={course.id}>
                            {course.code} - {course.name}
                          </SelectItem>
                        ))}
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

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <FormLabel>File</FormLabel>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    document.getElementById("file-upload")?.click()
                  }
                >
                  <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  {selectedFile ? "Change File" : "Choose File"}
                </Button>
                {selectedFile && (
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {selectedFile.name}
                  </Box>
                )}
                <Box component="input"
                  id="file-upload"
                  type="file"
                  sx={{ display: 'none' }}
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                  aria-label="Upload course material file"
                />
              </Box>
            </Box>

            <FormField
              control={form.control}
              name="is_published"
              render={({ field }) => (
                <FormItem sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    <FormLabel sx={{ fontSize: '1rem' }}>
                      Publish Immediately
                    </FormLabel>
                    <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Make this material visible to students
                    </Box>
                  </Box>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 2 }}>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  !selectedFile ||
                  uploadMaterialMutation.isPending ||
                  isChecking
                }
              >
                {isChecking
                  ? "Checking quota..."
                  : uploadMaterialMutation.isPending
                  ? "Uploading..."
                  : "Upload Material"}
              </Button>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
