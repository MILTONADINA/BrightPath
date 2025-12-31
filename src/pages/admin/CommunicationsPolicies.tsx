import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ChatIcon from "@mui/icons-material/Chat";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const CommunicationsPolicies = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Communications Policies</h1>
        <p className="text-muted-foreground">
          Configure who can message whom and communication settings
        </p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ChatIcon className="h-5 w-5" />
              Messaging Permissions
            </CardTitle>
            <CardDescription>
              Control which roles can send messages to other roles
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="parent-teacher">Parents can message teachers</Label>
              <Switch id="parent-teacher" defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="parent-principal">Parents can message principal</Label>
              <Switch id="parent-principal" defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="teacher-parents">Teachers can message parents</Label>
              <Switch id="teacher-parents" defaultChecked />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SecurityIcon className="h-5 w-5" />
              Approval Settings
            </CardTitle>
            <CardDescription>
              Configure message approval requirements
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="mass-approval">Require approval for mass messages</Label>
              <Switch id="mass-approval" defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="cross-dept">Allow cross-department communication</Label>
              <Switch id="cross-dept" defaultChecked />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PeopleIcon className="h-5 w-5" />
              Broadcast Permissions
            </CardTitle>
            <CardDescription>
              Who can send school-wide broadcasts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="principal-broadcast">Principal can broadcast</Label>
              <Switch id="principal-broadcast" defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="hod-broadcast">HOD can broadcast to department</Label>
              <Switch id="hod-broadcast" defaultChecked />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CommunicationsPolicies;
