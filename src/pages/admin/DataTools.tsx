/**
 * Data Tools
 * CSV templates, imports/exports, data health checks
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { Download, Upload, FileCheck, Database } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function DataTools() {
  const templates = [
    { name: "Students Import", type: "students", description: "Bulk import student records with guardian info" },
    { name: "Staff Import", type: "staff", description: "Bulk import staff with roles and departments" },
    { name: "Classes & Sections", type: "classes", description: "Import class structures and sections" },
    { name: "Fee Structures", type: "fees", description: "Import fee profiles and structures" },
  ];

  const recentImports = [
    { id: 1, file: "students_batch_2025.csv", type: "Students", records: 120, status: "completed", date: "2025-01-15" },
    { id: 2, file: "staff_jan_2025.csv", type: "Staff", records: 45, status: "completed", date: "2025-01-14" },
    { id: 3, file: "classes_term1.csv", type: "Classes", records: 12, status: "failed", date: "2025-01-13" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Tools"
        description="CSV templates, import/export, and data management"
      />

      {/* CSV Templates */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            CSV Templates
          </CardTitle>
          <CardDescription>
            Download templates for bulk data imports
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {templates.map((template) => (
              <div key={template.type} className="border rounded-lg p-4 hover:bg-accent/50 transition-colors">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <h4 className="font-medium">{template.name}</h4>
                    <p className="text-sm text-muted-foreground">{template.description}</p>
                  </div>
                  <Button variant="outline" size="sm">
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Bulk Import */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Bulk Import
          </CardTitle>
          <CardDescription>
            Upload CSV files to import data in bulk
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="border-2 border-dashed rounded-lg p-8 text-center">
            <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h4 className="font-medium mb-2">Drop CSV file or click to browse</h4>
            <p className="text-sm text-muted-foreground mb-4">
              Supports .csv files up to 10MB
            </p>
            <Button>
              Select File
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Import History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileCheck className="h-5 w-5" />
            Recent Imports
          </CardTitle>
          <CardDescription>
            Track your data import operations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Records</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentImports.map((import_) => (
                  <TableRow key={import_.id}>
                    <TableCell className="font-medium">{import_.file}</TableCell>
                    <TableCell>{import_.type}</TableCell>
                    <TableCell>{import_.records}</TableCell>
                    <TableCell>
                      <Badge variant={import_.status === 'completed' ? 'default' : 'destructive'}>
                        {import_.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{new Date(import_.date).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">
                        View Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Data Health */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Data Health Check
          </CardTitle>
          <CardDescription>
            Identify and fix data quality issues
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <h4 className="font-medium">Students without guardians</h4>
                <p className="text-sm text-muted-foreground">0 records found</p>
              </div>
              <Badge variant="outline" className="bg-success/10 text-success">
                Clean
              </Badge>
            </div>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <h4 className="font-medium">Staff without departments</h4>
                <p className="text-sm text-muted-foreground">0 records found</p>
              </div>
              <Badge variant="outline" className="bg-success/10 text-success">
                Clean
              </Badge>
            </div>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <h4 className="font-medium">Duplicate email addresses</h4>
                <p className="text-sm text-muted-foreground">0 records found</p>
              </div>
              <Badge variant="outline" className="bg-success/10 text-success">
                Clean
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
