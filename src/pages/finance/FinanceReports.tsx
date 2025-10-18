import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Download, TrendingUp } from "lucide-react";

const FinanceReports = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Finance Reports</h1>
          <p className="text-muted-foreground">
            Statements, aging, and collection efficiency
          </p>
        </div>
        <Button>
          <Download className="mr-2 h-4 w-4" />
          Export Report
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Statements
            </CardTitle>
            <CardDescription>Student account statements</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full">Generate Statements</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Collection Analysis
            </CardTitle>
            <CardDescription>Aging and efficiency metrics</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full">View Analysis</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default FinanceReports;
