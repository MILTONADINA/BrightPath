/**
 * Report Builder Component
 * Visual interface for creating custom analytics reports
 */

import React, { useState } from "react";
import Box from "@mui/material/Box";
import BarChartIcon from "@mui/icons-material/BarChart";
import PieChartIcon from "@mui/icons-material/PieChart";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useReportTemplates } from "@/hooks/useReportTemplates";

export function ReportBuilder() {
  const { createTemplate, isCreating } = useReportTemplates();
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    report_type: "finance" as const,
    is_public: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createTemplate({
      ...formData,
      organization_id: null,
      query_config: {},
      visualization_config: {},
      filters: {},
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Report Template</CardTitle>
        <CardDescription>
          Build a reusable report template for your analytics needs
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="name">Report Name</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Monthly Finance Summary"
              required
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Detailed financial overview for the month"
              rows={3}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="report_type">Report Type</Label>
            <Select
              value={formData.report_type}
              onValueChange={(value) => setFormData({ ...formData, report_type: value as "finance" })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="finance">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <TrendingUpIcon sx={{ height: 16, width: 16 }} />
                    <span>Finance</span>
                  </Box>
                </SelectItem>
                <SelectItem value="academic">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <BarChartIcon sx={{ height: 16, width: 16 }} />
                    <span>Academic</span>
                  </Box>
                </SelectItem>
                <SelectItem value="attendance">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PieChartIcon sx={{ height: 16, width: 16 }} />
                    <span>Attendance</span>
                  </Box>
                </SelectItem>
                <SelectItem value="enrollment">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ShowChartIcon sx={{ height: 16, width: 16 }} />
                    <span>Enrollment</span>
                  </Box>
                </SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Switch
              id="is_public"
              checked={formData.is_public}
              onCheckedChange={(checked) => setFormData({ ...formData, is_public: checked })}
            />
            <Label htmlFor="is_public">
              Make this template available to other schools in the organization
            </Label>
          </Box>

          <Button type="submit" disabled={isCreating} sx={{ width: '100%' }}>
            {isCreating ? "Creating..." : "Create Report Template"}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
