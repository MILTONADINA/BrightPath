import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Tag } from "lucide-react";

const FeeProfiles = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Fee Profiles</h1>
          <p className="text-muted-foreground">
            Define fee structures by program and term
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Profile
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="h-5 w-5" />
            Fee Structures
          </CardTitle>
          <CardDescription>Manage fee profiles, waivers, and scholarships</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Define fee amounts, payment terms, and scholarship rules
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default FeeProfiles;
