/**
 * Report Builder Component
 * Visual interface for creating custom analytics reports
 */

import React, { useState } from "react";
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
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Report Name</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Monthly Finance Summary"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Detailed financial overview for the month"
              rows={3}
            />
          </div>

          <div className="space-y-2">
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
                  <div className="flex items-center gap-2">
                    <TrendingUpIcon className="h-4 w-4" />
                    <span>Finance</span>
                  </div>
                </SelectItem>
                <SelectItem value="academic">
                  <div className="flex items-center gap-2">
                    <BarChartIcon className="h-4 w-4" />
                    <span>Academic</span>
                  </div>
                </SelectItem>
                <SelectItem value="attendance">
                  <div className="flex items-center gap-2">
                    <PieChartIcon className="h-4 w-4" />
                    <span>Attendance</span>
                  </div>
                </SelectItem>
                <SelectItem value="enrollment">
                  <div className="flex items-center gap-2">
                    <ShowChartIcon className="h-4 w-4" />
                    <span>Enrollment</span>
                  </div>
                </SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="is_public"
              checked={formData.is_public}
              onCheckedChange={(checked) => setFormData({ ...formData, is_public: checked })}
            />
            <Label htmlFor="is_public">
              Make this template available to other schools in the organization
            </Label>
          </div>

          <Button type="submit" disabled={isCreating} className="w-full">
            {isCreating ? "Creating..." : "Create Report Template"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
