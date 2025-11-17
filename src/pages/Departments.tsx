/**
 * Departments Page
 * Manages academic departments across the institution
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Plus, Building2 } from "lucide-react";

export default function Departments() {
  const { profile } = useAuth();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Departments</h1>
          <p className="text-muted-foreground">
            Manage academic departments and their structures
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Department
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Departments Overview
          </CardTitle>
          <CardDescription>
            View and manage all academic departments in your institution
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Department management functionality coming soon.</p>
            <p className="text-sm mt-2">
              This will allow you to create, edit, and manage academic departments.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

