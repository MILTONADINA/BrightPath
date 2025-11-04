/**
 * Network Management
 * View and manage all networks, institutions, and assignments
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { Plus, Building2, Users, DollarSign } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function NetworkManagement() {
  const navigate = useNavigate();

  const { data: networks, isLoading } = useQuery({
    queryKey: ["networks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("networks")
        .select(`
          *,
          network_users(count)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Network Management</h1>
          <p className="text-muted-foreground">Manage group networks and institutions</p>
        </div>
        <Button onClick={() => navigate("/platform/networks/create")}>
          <Plus className="mr-2 h-4 w-4" />
          Create Network
        </Button>
      </div>

      {/* Networks Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {networks?.map((network) => (
          <Card key={network.id} className="cursor-pointer hover:border-primary transition-colors">
            <CardHeader>
              <div className="flex items-center justify-between">
                <Building2 className="h-8 w-8 text-primary" />
                <Badge variant="outline">Active</Badge>
              </div>
              <CardTitle className="mt-4">{network.name}</CardTitle>
              <CardDescription>Network ID: {network.id}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground flex items-center">
                    <Users className="mr-2 h-4 w-4" />
                    Institutions
                  </span>
                  <span className="font-medium">0</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground flex items-center">
                    <DollarSign className="mr-2 h-4 w-4" />
                    Total Revenue
                  </span>
                  <span className="font-medium">$0</span>
                </div>
              </div>
              <Button
                className="w-full mt-4"
                variant="outline"
                onClick={() => navigate(`/platform/networks/${network.id}`)}
              >
                Manage
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Empty State */}
      {!isLoading && networks?.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No networks yet</h3>
            <p className="text-muted-foreground mb-4">Create your first network to get started</p>
            <Button onClick={() => navigate("/platform/networks/create")}>
              <Plus className="mr-2 h-4 w-4" />
              Create Network
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
