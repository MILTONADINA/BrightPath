import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { PlanTemplate } from "@/types/common";

interface PlanSelectionStepProps {
  onNext: (planId: string, isCustom?: boolean) => void;
  onBack: () => void;
}

export function PlanSelectionStep({ onNext, onBack }: PlanSelectionStepProps) {
  const [plans, setPlans] = useState<PlanTemplate[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadPlans();
  }, []);

  const loadPlans = async () => {
    try {
      const { data, error } = await supabase
        .from('plan_templates')
        .select(`
          id,
          name,
          status,
          pricing,
          features,
          parameters,
          version,
          created_at,
          updated_at
        `)
        .eq('status', 'active')
        .order('pricing->monthly', { ascending: true })
        .limit(20);

      if (error) throw error;
      setPlans((data || []) as PlanTemplate[]);
    } catch (error) {
      toast({
        title: "Error loading plans",
        description: error instanceof Error ? error.message : "Failed to load plans",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectPlan = (planId: string) => {
    setSelectedPlan(planId);
  };

  const handleSelectCustom = () => {
    setSelectedPlan("custom");
  };

  const handleContinue = () => {
    if (!selectedPlan) {
      toast({
        title: "Please select a plan",
        description: "You must choose a subscription plan to continue",
        variant: "destructive",
      });
      return;
    }
    onNext(selectedPlan, selectedPlan === "custom");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold">Choose Your Plan</h2>
        <p className="text-muted-foreground mt-2">
          Select a plan that fits your school's needs. You can upgrade anytime.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6 mt-8">
        {/* Custom Plan Card */}
        <Card
          className={`cursor-pointer transition-all border-2 border-primary ${
            selectedPlan === "custom"
              ? "ring-2 ring-primary shadow-lg"
              : "hover:shadow-md"
          }`}
          onClick={handleSelectCustom}
        >
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-primary">Build Custom Plan</CardTitle>
              {selectedPlan === "custom" && (
                <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                  <Check className="h-4 w-4 text-primary-foreground" />
                </div>
              )}
            </div>
            <CardDescription className="text-2xl font-bold mt-2">
              Flexible Pricing
              <span className="text-sm font-normal text-muted-foreground block mt-1">
                Pay for what you need
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <h4 className="font-semibold text-sm">Customize Everything:</h4>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">Choose specific features you need</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">Set your own capacity limits</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">Scale as you grow</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm">No unnecessary extras</span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t">
              <Badge variant="secondary" className="w-full justify-center">
                Recommended for unique needs
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Existing Plans */}
        {plans.map((plan) => (
          <Card
            key={plan.id}
            className={`cursor-pointer transition-all ${
              selectedPlan === plan.id
                ? "ring-2 ring-primary shadow-lg scale-[1.02]"
                : "hover:shadow-md hover:scale-[1.01]"
            }`}
            onClick={() => handleSelectPlan(plan.id)}
          >
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{plan.name}</CardTitle>
                {selectedPlan === plan.id && (
                  <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                    <Check className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
              </div>
              <CardDescription className="text-2xl font-bold mt-2">
                {(plan.pricing.base_monthly || plan.pricing.monthly || 0).toLocaleString()} KES
                <span className="text-sm font-normal text-muted-foreground">
                  /month
                </span>
              </CardDescription>
              {(plan.pricing.base_annual || plan.pricing.annual) && (
                <p className="text-sm text-muted-foreground">
                  or {(plan.pricing.base_annual || plan.pricing.annual || 0).toLocaleString()} KES/year
                </p>
              )}
            </CardHeader>
            <CardContent>
              {selectedPlan === plan.id ? (
                // Show all features when selected
                <>
                  <div className="space-y-3 mb-4">
                    <h4 className="font-semibold text-sm">Features:</h4>
                    <div className="max-h-48 overflow-y-auto space-y-2 pr-2">
                      {Object.entries(plan.features).map(([key, value]) => (
                        <div key={key} className="flex items-start gap-2">
                          <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                          <span className="text-sm">
                            {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                            {typeof value === 'number' && `: ${value}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t">
                    <h4 className="font-semibold text-sm mb-2">Capacity & Limits:</h4>
                    <div className="space-y-2">
                      {Object.entries(plan.parameters).map(([key, value]) => (
                        <div key={key} className="text-sm flex justify-between">
                          <span className="text-muted-foreground">
                            {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:
                          </span>
                          <span className="font-medium">{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                // Show summary when not selected
                <>
                  <div className="space-y-3">
                    <h4 className="font-semibold text-sm">Key Features:</h4>
                    {Object.entries(plan.features).slice(0, 5).map(([key, value]) => (
                      <div key={key} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                        <span className="text-sm">
                          {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          {typeof value === 'number' && `: ${value}`}
                        </span>
                      </div>
                    ))}
                    {Object.entries(plan.features).length > 5 && (
                      <p className="text-sm text-primary font-medium">
                        +{Object.entries(plan.features).length - 5} more features (click to view all)
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-4 border-t">
                    <h4 className="font-semibold text-sm mb-2">Limits:</h4>
                    {Object.entries(plan.parameters).slice(0, 3).map(([key, value]) => (
                      <div key={key} className="text-sm text-muted-foreground">
                        • {key.replace(/_/g, ' ')}: {String(value)}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {plans.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No plans available at this time.</p>
          <p className="text-sm text-muted-foreground mt-2">
            Please contact support for assistance.
          </p>
        </div>
      )}

      <div className="flex justify-between pt-6">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={handleContinue} disabled={!selectedPlan || isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            "Continue"
          )}
        </Button>
      </div>
    </div>
  );
}
