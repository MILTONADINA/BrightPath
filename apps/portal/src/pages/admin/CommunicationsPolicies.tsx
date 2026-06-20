import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ChatIcon from "@mui/icons-material/Chat";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import {
  fetchCommunicationPolicies,
  updateCommunicationPolicies,
  type CommunicationPolicies,
} from "@/lib/api/communication";

type PolicyKey = keyof CommunicationPolicies;

const ROW: { key: PolicyKey; label: string }[][] = [
  [
    { key: "parents_can_message_teachers", label: "Parents can message teachers" },
    { key: "parents_can_message_principal", label: "Parents can message principal" },
    { key: "teachers_can_message_parents", label: "Teachers can message parents" },
  ],
  [
    { key: "require_mass_message_approval", label: "Require approval for mass messages" },
    { key: "allow_cross_department", label: "Allow cross-department communication" },
  ],
  [
    { key: "principal_can_broadcast", label: "Principal can broadcast" },
    { key: "hod_can_broadcast_department", label: "HOD can broadcast to department" },
  ],
];

const CommunicationsPolicies = () => {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["communication", "policies"],
    queryFn: fetchCommunicationPolicies,
  });

  const [policies, setPolicies] = useState<CommunicationPolicies | null>(null);
  useEffect(() => {
    if (data) setPolicies(data);
  }, [data]);

  const mutation = useMutation({
    mutationFn: (next: CommunicationPolicies) => updateCommunicationPolicies(next),
    onSuccess: (saved) => {
      setPolicies(saved);
      queryClient.setQueryData(["communication", "policies"], saved);
      toast.success("Communication policies saved");
    },
    onError: () => toast.error("Failed to save communication policies"),
  });

  const toggle = (key: PolicyKey, checked: boolean) =>
    setPolicies((prev) => (prev ? { ...prev, [key]: checked } : prev));

  const renderRow = (key: PolicyKey, label: string) => (
    <Box
      key={key}
      sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
    >
      <Label htmlFor={key}>{label}</Label>
      <Switch
        id={key}
        checked={policies ? policies[key] : false}
        onCheckedChange={(checked) => toggle(key, checked)}
        disabled={!policies || mutation.isPending}
      />
    </Box>
  );

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError) {
    return (
      <Box sx={{ py: 4 }}>
        <Box component="p" sx={{ color: "error.main" }}>
          Failed to load communication policies. Please try again.
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2 }}>
        <div>
          <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>
            Communications Policies
          </Box>
          <Box component="p" sx={{ color: "text.secondary" }}>
            Configure who can message whom and communication settings
          </Box>
        </div>
        <Button
          onClick={() => policies && mutation.mutate(policies)}
          disabled={!policies || mutation.isPending}
        >
          {mutation.isPending ? "Saving…" : "Save changes"}
        </Button>
      </Box>

      <Box sx={{ display: "grid", gap: 3 }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <ChatIcon sx={{ height: 20, width: 20 }} />
              Messaging Permissions
            </CardTitle>
            <CardDescription>
              Control which roles can send messages to other roles
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {ROW[0].map((r) => renderRow(r.key, r.label))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <SecurityIcon sx={{ height: 20, width: 20 }} />
              Approval Settings
            </CardTitle>
            <CardDescription>Configure message approval requirements</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {ROW[1].map((r) => renderRow(r.key, r.label))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <PeopleIcon sx={{ height: 20, width: 20 }} />
              Broadcast Permissions
            </CardTitle>
            <CardDescription>Who can send school-wide broadcasts</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {ROW[2].map((r) => renderRow(r.key, r.label))}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default CommunicationsPolicies;
