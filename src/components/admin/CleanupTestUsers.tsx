import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client.ts";
import { Loader2, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function CleanupTestUsers() {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  // SECURITY: Only show this dangerous button in development mode
  // This button deletes ALL users and should NEVER be visible in production
  if (import.meta.env.PROD) {
    return null;
  }

  const handleCleanup = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("cleanup-test-users", {
        body: { confirm: "DELETE_ALL" },
      });

      if (error) throw error;

      toast({
        title: "Cleanup Complete",
        description: `Successfully deleted ${data.deletedCount} test user(s)`,
      });

      // Refresh the page after cleanup
      setTimeout(() => {
        window.location.reload();
      }, 2000);
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Cleanup error:", error);
      toast({
        title: "Cleanup Failed",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to cleanup test users",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <Trash2 className="mr-2 h-4 w-4" />
          Cleanup Test Users
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently delete ALL users and their associated data from the system.
            This action cannot be undone and is intended for development cleanup only.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleCleanup}
            disabled={isLoading}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Yes, Delete All Users
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
