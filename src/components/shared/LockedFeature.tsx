import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lock, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router-dom";

type LockedFeatureProps = {
  featureName: string;
  description: string;
  requiredPlan?: string;
  icon?: React.ReactNode;
};

export function LockedFeature({
  featureName,
  description,
  requiredPlan,
  icon,
}: LockedFeatureProps) {
  const navigate = useNavigate();

  return (
    <Card className="border-2 border-dashed">
      <CardHeader className="text-center">
        <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
          {icon || <Lock className="h-6 w-6 text-muted-foreground" />}
        </div>
        <CardTitle className="flex items-center justify-center gap-2">
          <Lock className="h-5 w-5" />
          {featureName}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 text-center">
        {requiredPlan && (
          <div>
            <p className="text-sm text-muted-foreground mb-2">Available on:</p>
            <Badge variant="outline" className="text-base px-4 py-1">
              {requiredPlan}
            </Badge>
          </div>
        )}

        <div className="space-y-2">
          <Button
            onClick={() => navigate("/settings")}
            className="w-full"
          >
            <TrendingUp className="mr-2 h-4 w-4" />
            Request Upgrade
          </Button>

          <p className="text-xs text-muted-foreground">
            Contact our team to enable this feature for your school
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
