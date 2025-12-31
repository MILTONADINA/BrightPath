import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";

const messageSchema = z.object({
  recipient_type: z.string().min(1, "Recipient type is required"),
  subject: z.string().min(1, "Subject is required").max(200),
  body: z.string().min(1, "Message body is required").max(5000),
  priority: z.string().optional(),
});

type MessageFormData = z.infer<typeof messageSchema>;

export default function ComposeMessageDialog() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  const form = useForm<MessageFormData>({
    resolver: zodResolver(messageSchema),
    defaultValues: {
      recipient_type: "",
      subject: "",
      body: "",
      priority: "normal",
    },
  });

  // Create message mutation
  const createMutation = useMutation({
    mutationFn: async (data: MessageFormData & { recipients: string[] }) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");
      
      // Create internal message
      const { data: message, error } = await supabase
        .from("messages")
        .insert({
          sender_id: user?.id,
          subject: data.subject,
          body: data.body,
          priority: data.priority || "normal",
          tenant_id: profile.tenant_id,
        })
        .select()
        .single();

      if (error) throw error;

      // Create message recipients
      if (data.recipients.length > 0) {
        const recipientRecords = data.recipients.map(recipientId => ({
          message_id: message.id,
          recipient_id: recipientId,
          tenant_id: profile.tenant_id,
        }));

        const { error: recipientError } = await supabase
          .from("message_recipients")
          .insert(recipientRecords);

        if (recipientError) {
          prodConsole.error("Error creating message recipients:", recipientError);
        }
      }

      return message;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      toast({
        title: "Message sent",
        description: "Your message has been sent successfully",
      });
      setOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error sending message",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (values: MessageFormData) => {
    try {
      // Fetch recipient IDs based on type
      let recipientIds: string[] = [];

      if (!profile?.tenant_id) {
        toast({
          title: "Error",
          description: "No tenant context available",
          variant: "destructive",
        });
        return;
      }

      if (values.recipient_type === "all_staff") {
        // Get all staff (users with staff-related roles)
        const { data } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("tenant_id", profile.tenant_id)
          .in("role", ["teacher", "admin", "principal", "hod", "finance", "librarian"])
          .neq("user_id", user?.id || "");
        recipientIds = [...new Set(data?.map((r) => r.user_id) || [])];
      } else if (values.recipient_type === "all_teachers") {
        // Get all users with teacher role
        const { data } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("tenant_id", profile.tenant_id)
          .eq("role", "teacher")
          .neq("user_id", user?.id || "");
        recipientIds = data?.map((r) => r.user_id) || [];
      } else if (values.recipient_type === "all_students") {
        // Get all student profile IDs
        const { data } = await supabase
          .from("students")
          .select("id")
          .eq("tenant_id", profile.tenant_id)
          .is("deleted_at", null);
        recipientIds = data?.map((s) => s.id) || [];
      } else if (values.recipient_type === "all_parents") {
        // Get all users with parent role
        const { data } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("tenant_id", profile.tenant_id)
          .eq("role", "parent");
        recipientIds = data?.map((r) => r.user_id) || [];
      }

      createMutation.mutate({
        ...values,
        recipients: recipientIds,
      });
    } catch (error) {
      prodConsole.error("Error preparing message:", error);
      toast({
        title: "Error sending message",
        description: "Failed to prepare recipients",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <AddIcon className="mr-2 h-4 w-4" />
          Compose Message
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Compose New Message</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="recipient_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Send To</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select recipients" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="all_staff">All Staff</SelectItem>
                      <SelectItem value="all_teachers">All Teachers</SelectItem>
                      <SelectItem value="all_students">All Students</SelectItem>
                      <SelectItem value="all_parents">All Parents</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Subject</FormLabel>
                  <FormControl>
                    <Input placeholder="Enter message subject" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Priority</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select priority" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="normal">Normal</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Message</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Type your message here..."
                      className="min-h-[200px]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Sending..." : "Send Message"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
