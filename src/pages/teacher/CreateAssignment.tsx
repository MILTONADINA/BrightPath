/**
 * Teacher Create Assignment Page
 * Form to create new homework/classwork assignments
 */

import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import {
  useCreateAssignment,
  useUpdateAssignment,
  useAssignment,
  useUploadAssignmentFile,
  useDeleteFile,
} from "@/hooks/useAssignments";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ArrowLeft, Upload, X, File, Download, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import type { AssignmentType } from "@/types/database";

// Form validation schema
const assignmentSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().optional(),
  instructions: z.string().optional(),
  assignment_type: z.enum([
    "homework",
    "classwork",
    "project",
    "essay",
    "presentation",
    "lab_report",
    "other",
  ]),
  course_id: z.string().min(1, "Course is required"),
  class_section_id: z.string().min(1, "Class is required"),
  term_id: z.string().min(1, "Term is required"),
  due_date: z.date({ required_error: "Due date is required" }),
  due_time: z.string().default("23:59"),
  close_date: z.date().optional(),
  total_points: z.number().min(1).default(100),
  passing_points: z.number().min(0).optional(),
  weight: z.number().min(0).default(1),
  allow_late_submission: z.boolean().default(true),
  late_penalty_percent: z.number().min(0).max(100).default(0),
  max_late_days: z.number().min(0).default(7),
  allow_resubmission: z.boolean().default(false),
  max_resubmissions: z.number().min(1).default(1),
  require_file_upload: z.boolean().default(false),
  require_text_entry: z.boolean().default(false),
  max_files: z.number().min(1).default(5),
  max_file_size_mb: z.number().min(1).default(10),
});

type AssignmentFormData = z.infer<typeof assignmentSchema>;

export default function CreateAssignment() {
  const navigate = useNavigate();
  const { assignmentId } = useParams<{ assignmentId?: string }>();
  const { profile } = useAuth();
  const isEditMode = !!assignmentId;

  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);

  // Load existing assignment for edit mode
  const { data: existingAssignment, isLoading: loadingAssignment } =
    useAssignment(assignmentId || "");

  // Load courses for the teacher
  const { data: courses, isLoading: loadingCourses } = useQuery({
    queryKey: ["teacher-courses", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data, error } = await supabase
        .from("courses")
        .select("id, name, code, class_sections(id, name)")
        .eq("tenant_id", profile.tenant_id)
        .order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Load terms
  const { data: terms, isLoading: loadingTerms } = useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data, error } = await supabase
        .from("terms")
        .select("id, name, is_current")
        .eq("tenant_id", profile.tenant_id)
        .order("start_date", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Mutations
  const createAssignment = useCreateAssignment();
  const updateAssignment = useUpdateAssignment();
  const uploadFile = useUploadAssignmentFile();
  const deleteFile = useDeleteFile();

  // Form setup
  const form = useForm<AssignmentFormData>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      title: "",
      description: "",
      instructions: "",
      assignment_type: "homework",
      course_id: "",
      class_section_id: "",
      term_id: "",
      due_time: "23:59",
      total_points: 100,
      passing_points: 40,
      weight: 1,
      allow_late_submission: true,
      late_penalty_percent: 0,
      max_late_days: 7,
      allow_resubmission: false,
      max_resubmissions: 1,
      require_file_upload: false,
      require_text_entry: false,
      max_files: 5,
      max_file_size_mb: 10,
    },
  });

  // Load existing data in edit mode
  useEffect(() => {
    if (isEditMode && existingAssignment) {
      const dueDate = new Date(existingAssignment.due_date);
      form.reset({
        title: existingAssignment.title,
        description: existingAssignment.description || "",
        instructions: existingAssignment.instructions || "",
        assignment_type: existingAssignment.assignment_type,
        course_id: existingAssignment.course_id,
        class_section_id: existingAssignment.class_section_id,
        term_id: existingAssignment.term_id,
        due_date: dueDate,
        due_time: format(dueDate, "HH:mm"),
        close_date: existingAssignment.close_date
          ? new Date(existingAssignment.close_date)
          : undefined,
        total_points: existingAssignment.total_points || 100,
        passing_points: existingAssignment.passing_points || 40,
        weight: existingAssignment.weight || 1,
        allow_late_submission: existingAssignment.allow_late_submission ?? true,
        late_penalty_percent: existingAssignment.late_penalty_percent || 0,
        max_late_days: existingAssignment.max_late_days || 7,
        allow_resubmission: existingAssignment.allow_resubmission ?? false,
        max_resubmissions: existingAssignment.max_resubmissions || 1,
        require_file_upload: existingAssignment.require_file_upload ?? false,
        require_text_entry: existingAssignment.require_text_entry ?? false,
        max_files: existingAssignment.max_files || 5,
        max_file_size_mb: existingAssignment.max_file_size_mb || 10,
      });
    }
  }, [isEditMode, existingAssignment, form]);

  // Set default term to current term
  useEffect(() => {
    if (terms && !form.getValues("term_id")) {
      const currentTerm = terms.find((t) => t.is_current);
      if (currentTerm) {
        form.setValue("term_id", currentTerm.id);
      }
    }
  }, [terms, form]);

  // Dropzone for file attachments
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (acceptedFiles) => {
      setUploadedFiles((prev) => [...prev, ...acceptedFiles]);
    },
    accept: {
      "application/pdf": [".pdf"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        [".docx"],
      "image/*": [".jpg", ".jpeg", ".png", ".gif"],
    },
    maxSize: 10 * 1024 * 1024, // 10MB
  });

  const removeUploadedFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDeleteExistingFile = async (
    fileId: string,
    storagePath: string
  ) => {
    await deleteFile.mutateAsync({
      fileId,
      fileType: "assignment",
      storagePath,
    });
  };

  const onSubmit = async (data: AssignmentFormData) => {
    try {
      // Combine date and time
      const dueDateWithTime = new Date(data.due_date);
      const [hours, minutes] = data.due_time.split(":");
      dueDateWithTime.setHours(parseInt(hours), parseInt(minutes));

      const assignmentData = {
        title: data.title,
        description: data.description,
        instructions: data.instructions,
        assignment_type: data.assignment_type as AssignmentType,
        course_id: data.course_id,
        class_section_id: data.class_section_id,
        term_id: data.term_id,
        due_date: dueDateWithTime.toISOString(),
        close_date: data.close_date?.toISOString(),
        total_points: data.total_points,
        passing_points: data.passing_points,
        weight: data.weight,
        allow_late_submission: data.allow_late_submission,
        late_penalty_percent: data.late_penalty_percent,
        max_late_days: data.max_late_days,
        allow_resubmission: data.allow_resubmission,
        max_resubmissions: data.max_resubmissions,
        require_file_upload: data.require_file_upload,
        require_text_entry: data.require_text_entry,
        max_files: data.max_files,
        max_file_size_mb: data.max_file_size_mb,
      };

      let resultId: string;

      if (isEditMode && assignmentId) {
        const result = await updateAssignment.mutateAsync({
          id: assignmentId,
          ...assignmentData,
        });
        resultId = assignmentId;
      } else {
        const result = await createAssignment.mutateAsync(assignmentData);
        resultId = result.id;
      }

      // Upload any new files
      if (uploadedFiles.length > 0) {
        for (const file of uploadedFiles) {
          await uploadFile.mutateAsync({
            assignmentId: resultId,
            file,
          });
        }
      }

      navigate("/teacher/assignments");
    } catch (error) {
      // Error handled by mutation
    }
  };

  const selectedCourse = courses?.find((c) => c.id === form.watch("course_id"));
  const isLoading = loadingAssignment || loadingCourses || loadingTerms;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => navigate("/teacher/assignments")}>
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Assignments
      </Button>

      <PageHeader
        title={isEditMode ? "Edit Assignment" : "Create Assignment"}
        description="Create a new homework or classwork assignment for your students"
      />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Main Form */}
            <div className="lg:col-span-2 space-y-6">
              {/* Basic Info */}
              <Card>
                <CardHeader>
                  <CardTitle>Assignment Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Title *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Chapter 5 Homework"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="assignment_type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Type</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="homework">Homework</SelectItem>
                              <SelectItem value="classwork">
                                Classwork
                              </SelectItem>
                              <SelectItem value="project">Project</SelectItem>
                              <SelectItem value="essay">Essay</SelectItem>
                              <SelectItem value="presentation">
                                Presentation
                              </SelectItem>
                              <SelectItem value="lab_report">
                                Lab Report
                              </SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="term_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Term *</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select term" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {terms?.map((term) => (
                                <SelectItem key={term.id} value={term.id}>
                                  {term.name} {term.is_current && "(Current)"}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="course_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Course/Subject *</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select course" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {courses?.map((course) => (
                                <SelectItem key={course.id} value={course.id}>
                                  {course.name} ({course.code})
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
                      name="class_section_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Class *</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                            disabled={!selectedCourse}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select class" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {(
                                selectedCourse?.class_sections as {
                                  id: string;
                                  name: string;
                                }[]
                              )?.map((section) => (
                                <SelectItem key={section.id} value={section.id}>
                                  {section.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormDescription>
                            Select a course first to see available classes
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Brief description of the assignment..."
                            {...field}
                            rows={3}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="instructions"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Instructions</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Detailed instructions for students..."
                            {...field}
                            rows={5}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {/* File Attachments */}
              <Card>
                <CardHeader>
                  <CardTitle>Attachments</CardTitle>
                  <CardDescription>
                    Add reference materials, worksheets, or resources
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Existing files (edit mode) */}
                  {isEditMode &&
                    existingAssignment?.files &&
                    existingAssignment.files.length > 0 && (
                      <div className="space-y-2">
                        <Label>Existing Files</Label>
                        {existingAssignment.files.map((file) => (
                          <div
                            key={file.id}
                            className="flex items-center justify-between p-3 border rounded-lg"
                          >
                            <div className="flex items-center gap-2">
                              <File className="h-4 w-4 text-muted-foreground" />
                              <span className="text-sm">{file.file_name}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  window.open(file.file_url || "", "_blank")
                                }
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() =>
                                  handleDeleteExistingFile(
                                    file.id,
                                    file.storage_path
                                  )
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                  {/* New files to upload */}
                  {uploadedFiles.length > 0 && (
                    <div className="space-y-2">
                      <Label>New Files</Label>
                      {uploadedFiles.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 border rounded-lg border-primary/50"
                        >
                          <div className="flex items-center gap-2">
                            <Upload className="h-4 w-4 text-primary" />
                            <span className="text-sm">{file.name}</span>
                            <span className="text-xs text-muted-foreground">
                              ({(file.size / 1024).toFixed(1)} KB)
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => removeUploadedFile(index)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Dropzone */}
                  <div
                    {...getRootProps()}
                    className={cn(
                      "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
                      isDragActive
                        ? "border-primary bg-primary/5"
                        : "border-muted-foreground/25 hover:border-primary/50"
                    )}
                  >
                    <input {...getInputProps()} />
                    <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    {isDragActive ? (
                      <p className="text-primary">Drop files here...</p>
                    ) : (
                      <p className="text-muted-foreground">
                        Drag & drop files here, or click to select
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-2">
                      PDF, Word, Images (max 10MB each)
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Due Date & Points */}
              <Card>
                <CardHeader>
                  <CardTitle>Schedule & Points</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="due_date"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Due Date *</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  "w-full pl-3 text-left font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value ? (
                                  format(field.value, "PPP")
                                ) : (
                                  <span>Pick a date</span>
                                )}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              disabled={(date) => date < new Date()}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="due_time"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Due Time</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid gap-4 grid-cols-2">
                    <FormField
                      control={form.control}
                      name="total_points"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Total Points</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              {...field}
                              onChange={(e) =>
                                field.onChange(parseInt(e.target.value))
                              }
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="passing_points"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Passing</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              {...field}
                              onChange={(e) =>
                                field.onChange(parseInt(e.target.value))
                              }
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Submission Settings */}
              <Card>
                <CardHeader>
                  <CardTitle>Submission Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="require_text_entry"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel>Require text entry</FormLabel>
                          <FormDescription className="text-xs">
                            Students must type a response
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="require_file_upload"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel>Require file upload</FormLabel>
                          <FormDescription className="text-xs">
                            Students must upload files
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="allow_late_submission"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel>Allow late submissions</FormLabel>
                          <FormDescription className="text-xs">
                            Accept work after due date
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  {form.watch("allow_late_submission") && (
                    <div className="grid gap-4 grid-cols-2">
                      <FormField
                        control={form.control}
                        name="late_penalty_percent"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Late penalty %</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                {...field}
                                onChange={(e) =>
                                  field.onChange(parseInt(e.target.value))
                                }
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="max_late_days"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Max late days</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                {...field}
                                onChange={(e) =>
                                  field.onChange(parseInt(e.target.value))
                                }
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}

                  <FormField
                    control={form.control}
                    name="allow_resubmission"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel>Allow resubmission</FormLabel>
                          <FormDescription className="text-xs">
                            Students can revise and resubmit
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {/* Actions */}
              <div className="flex flex-col gap-2">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={
                    createAssignment.isPending || updateAssignment.isPending
                  }
                >
                  {createAssignment.isPending || updateAssignment.isPending
                    ? "Saving..."
                    : isEditMode
                    ? "Update Assignment"
                    : "Create Assignment"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/teacher/assignments")}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
