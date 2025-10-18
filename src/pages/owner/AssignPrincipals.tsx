import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UserPlus, Users } from "lucide-react";

const AssignPrincipals = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Assign Principals</h1>
          <p className="text-muted-foreground">
            Assign or replace principals for schools in your network
          </p>
        </div>
        <Button>
          <UserPlus className="mr-2 h-4 w-4" />
          Assign Principal
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            School Leadership
          </CardTitle>
          <CardDescription>Manage principal assignments across your network</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Assign principals to schools or initiate principal transfers between schools
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default AssignPrincipals;
