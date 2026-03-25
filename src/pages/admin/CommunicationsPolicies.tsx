import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ChatIcon from "@mui/icons-material/Chat";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import Box from "@mui/material/Box";

const CommunicationsPolicies = () => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Communications Policies</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Configure who can message whom and communication settings
        </Box>
      </div>

      <Box sx={{ display: 'grid', gap: 3 }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ChatIcon sx={{ height: 20, width: 20 }} />
              Messaging Permissions
            </CardTitle>
            <CardDescription>
              Control which roles can send messages to other roles
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label htmlFor="parent-teacher">Parents can message teachers</Label>
              <Switch id="parent-teacher" defaultChecked />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label htmlFor="parent-principal">Parents can message principal</Label>
              <Switch id="parent-principal" defaultChecked />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label htmlFor="teacher-parents">Teachers can message parents</Label>
              <Switch id="teacher-parents" defaultChecked />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SecurityIcon sx={{ height: 20, width: 20 }} />
              Approval Settings
            </CardTitle>
            <CardDescription>
              Configure message approval requirements
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label htmlFor="mass-approval">Require approval for mass messages</Label>
              <Switch id="mass-approval" defaultChecked />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label htmlFor="cross-dept">Allow cross-department communication</Label>
              <Switch id="cross-dept" defaultChecked />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PeopleIcon sx={{ height: 20, width: 20 }} />
              Broadcast Permissions
            </CardTitle>
            <CardDescription>
              Who can send school-wide broadcasts
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label htmlFor="principal-broadcast">Principal can broadcast</Label>
              <Switch id="principal-broadcast" defaultChecked />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label htmlFor="hod-broadcast">HOD can broadcast to department</Label>
              <Switch id="hod-broadcast" defaultChecked />
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default CommunicationsPolicies;
