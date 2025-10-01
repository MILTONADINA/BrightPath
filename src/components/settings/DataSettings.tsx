import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Database, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export const DataSettings = () => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const { toast } = useToast();

  const handleLoadDemoData = async () => {
    setLoading(true);
    setResult(null);

    try {
      const { data, error } = await supabase.functions.invoke('seed-demo-data');

      if (error) throw error;

      setResult(data);
      toast({
        title: "Demo Data Loaded Successfully",
        description: "All demo data has been populated in your system.",
      });
    } catch (error: any) {
      console.error('Error loading demo data:', error);
      toast({
        title: "Error Loading Demo Data",
        description: error.message || "Failed to load demo data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            <CardTitle>Demo Data</CardTitle>
          </div>
          <CardDescription>
            Load sample data for testing and demonstration purposes
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              This will populate your system with demo students, staff, grades, attendance, fees, and timetable data.
              The operation is idempotent - safe to run multiple times without duplicating data.
            </AlertDescription>
          </Alert>

          <Button 
            onClick={handleLoadDemoData} 
            disabled={loading}
            className="w-full"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading Demo Data...
              </>
            ) : (
              <>
                <Database className="mr-2 h-4 w-4" />
                Load Demo Data
              </>
            )}
          </Button>

          {result && (
            <Card className="bg-muted">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  <CardTitle className="text-base">Import Summary</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {Object.entries(result.summary || {}).map(([key, value]) => (
                    <div key={key} className="flex justify-between">
                      <span className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}:</span>
                      <span className="font-medium">{String(value)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Alert>
            <AlertDescription className="text-sm">
              <strong>Note:</strong> To test the system, sign up for a new account via the Auth screen. 
              Your account will be automatically linked to your school's tenant.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
};
