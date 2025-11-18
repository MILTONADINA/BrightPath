import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, School, Users } from "lucide-react";

const SchoolsDirectory = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Schools Directory</h1>
          <p className="text-muted-foreground">
            View schools in your network (metadata and leadership only)
          </p>
        </div>
        <Button onClick={() => navigate("/owner/schools?action=add")}>
          <Plus className="mr-2 h-4 w-4" />
          Add School
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <School className="h-5 w-5" />
              Nairobi Campus
            </CardTitle>
            <CardDescription>Primary & Secondary</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span>845 students</span>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => navigate("/owner/schools")}
            >
              View Profile
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <School className="h-5 w-5" />
              Mombasa Branch
            </CardTitle>
            <CardDescription>Secondary Only</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span>520 students</span>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => navigate("/owner/schools")}
            >
              View Profile
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SchoolsDirectory;
