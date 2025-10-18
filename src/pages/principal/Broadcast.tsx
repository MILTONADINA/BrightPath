import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Users } from "lucide-react";

const Broadcast = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">School-wide Broadcast</h1>
        <p className="text-muted-foreground">
          Send announcements to staff, students, and guardians
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            New Broadcast
          </CardTitle>
          <CardDescription>Send messages per consent preferences</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Recipients</label>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">
                <Users className="mr-2 h-4 w-4" />
                All Staff
              </Button>
              <Button variant="outline" size="sm">
                <Users className="mr-2 h-4 w-4" />
                All Students
              </Button>
              <Button variant="outline" size="sm">
                <Users className="mr-2 h-4 w-4" />
                All Guardians
              </Button>
            </div>
          </div>
          <Textarea placeholder="Type your announcement..." rows={6} />
          <Button className="w-full">
            <Send className="mr-2 h-4 w-4" />
            Send Broadcast
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default Broadcast;
