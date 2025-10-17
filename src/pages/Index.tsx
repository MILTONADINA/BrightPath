import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { CustomPlanBuilder } from "@/components/pricing/CustomPlanBuilder";
import { STANDALONE_BASE_PRICES, GROUP_BASE_PRICES } from "@/lib/pricing/constants";
import { Loader2 } from "lucide-react";
import { 
  GraduationCap, 
  Users, 
  BookOpen, 
  CreditCard, 
  BarChart3, 
  Shield,
  Globe,
  Zap,
  CheckCircle2,
  ArrowRight,
  Menu,
  X,
  ChevronDown
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const Index = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [planTemplates, setPlanTemplates] = useState<any[]>([]);
  const [groupPricing, setGroupPricing] = useState<Record<string, number>>({});
  const [pricingLoading, setPricingLoading] = useState(true);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);

  const features = [
    {
      icon: Users,
      title: "Student & Staff Management",
      description: "Comprehensive profiles, admissions, and HR management in one place"
    },
    {
      icon: BookOpen,
      title: "Academic Excellence",
      description: "Grades, exams, timetables, and assignments with powerful analytics"
    },
    {
      icon: CreditCard,
      title: "Smart Fee Management",
      description: "M-Pesa, MTN, Airtel Money integration with automated invoicing"
    },
    {
      icon: BarChart3,
      title: "Advanced Analytics",
      description: "Real-time insights into performance, attendance, and finances"
    },
    {
      icon: Shield,
      title: "Enterprise Security",
      description: "Bank-level encryption, 2FA, and role-based access control"
    },
    {
      icon: Globe,
      title: "Works Offline",
      description: "PWA technology ensures access even with poor connectivity"
    }
  ];

  // Load plan templates (rich features) and group pricing
  useEffect(() => {
    const loadData = async () => {
      try {
        // Load plan templates with rich features
        const { data: templates, error: templatesError } = await supabase
          .from('plan_templates')
          .select('*')
          .eq('status', 'active')
          .order('pricing->base_monthly', { ascending: true });

        if (templatesError) throw templatesError;
        setPlanTemplates(templates || []);

        // Set group pricing from centralized constants
        const pricingMap: Record<string, number> = {
          free: 0,
          bronze: GROUP_BASE_PRICES.bronze,
          silver: GROUP_BASE_PRICES.silver,
          gold: GROUP_BASE_PRICES.gold,
          platinum: GROUP_BASE_PRICES.platinum,
        };
        setGroupPricing(pricingMap);

      } catch (error) {
        console.error("Error loading plans:", error);
      } finally {
        setPricingLoading(false);
      }
    };
    loadData();
  }, []);

  const getFeatureDisplay = (featureKey: string, featureValue: any) => {
    if (typeof featureValue === 'string') {
      return featureKey.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase());
    }
    return featureKey.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase());
  };

  const standalonePlans = planTemplates.filter(p => !p.name.toLowerCase().includes('custom'));
  const groupPlans = planTemplates.filter(p => !p.name.toLowerCase().includes('custom'));
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-sm">
        <div className="container mx-auto px-4">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground">
                <GraduationCap className="h-4 w-4 text-background" />
              </div>
              <span className="font-semibold">SchoolHub</span>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden items-center gap-6 md:flex">
              <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-all duration-200 hover-lift">
                Features
              </a>
              <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-all duration-200 hover-lift">
                Pricing
              </a>
              <a href="#about" className="text-sm text-muted-foreground hover:text-foreground transition-all duration-200 hover-lift">
                About
              </a>
              <Button variant="ghost" size="sm" onClick={() => navigate("/auth")} className="hover-scale">
                Sign in
              </Button>
              <Button size="sm" onClick={() => navigate("/school-admin/signup")} className="hover-glow">
                Sign up
              </Button>
            </div>

            {/* Mobile Menu Button */}
            <button
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="border-t bg-background p-4 md:hidden">
            <div className="flex flex-col gap-4">
              <a href="#features" className="text-sm">Features</a>
              <a href="#pricing" className="text-sm">Pricing</a>
              <a href="#about" className="text-sm">About</a>
              <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => navigate("/auth")}>
                Sign in
              </Button>
              <Button size="sm" className="w-full" onClick={() => navigate("/school-admin/signup")}>
                Sign up
              </Button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b">
        <div className="container relative mx-auto px-4 py-24 md:py-40">
          <div className="mx-auto max-w-6xl text-center">
            <div className="space-y-8 flex flex-col items-center">
              <h1 className="text-5xl font-bold tracking-tight md:text-7xl lg:text-8xl">
                Modern school
                <br />
                management for
                <br />
                <span className="text-muted-foreground">Africa</span>
              </h1>
              <p className="max-w-2xl text-xl text-muted-foreground md:text-2xl">
                Complete platform for student records, academic tracking, fee management, 
                and real-time analytics. Built for reliability, works offline.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center justify-center">
                <Button 
                  size="lg" 
                  className="h-12 px-8 text-base hover-glow"
                  onClick={() => navigate("/school-admin/signup")}
                >
                  Sign up
                </Button>
                <Button 
                  size="lg" 
                  variant="outline"
                  className="h-12 px-8 text-base hover-3d"
                  onClick={() => navigate("/auth")}
                >
                  Sign in
                </Button>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-success" />
                  Free up to 50 students
                </span>
                <span className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-success" />
                  No credit card required
                </span>
                <span className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-success" />
                  Works offline
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="border-b py-24 md:py-32">
        <div className="container mx-auto px-4">
          <div className="mb-16 max-w-3xl mx-auto text-center">
            <h2 className="mb-4 text-4xl font-bold tracking-tight md:text-5xl">
              Everything you need
            </h2>
            <p className="text-xl text-muted-foreground">
              Complete school management tools built for African institutions
            </p>
          </div>
          <div className="grid gap-px bg-border md:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto">
            {features.map((feature, index) => (
              <div 
                key={index} 
                className="group bg-background p-8 transition-all duration-300 hover:bg-muted/50 hover:shadow-lg hover:-translate-y-1 cursor-pointer"
              >
                <feature.icon className="mb-6 h-8 w-8 text-muted-foreground transition-all duration-300 group-hover:text-foreground group-hover:scale-110" />
                <h3 className="mb-3 text-lg font-semibold transition-colors group-hover:text-primary">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="border-b py-24 md:py-32">
        <div className="container mx-auto px-4">
          <div className="mb-16 max-w-3xl mx-auto text-center">
            <h2 className="mb-4 text-4xl font-bold tracking-tight md:text-5xl">
              Pricing
            </h2>
            <p className="text-xl text-muted-foreground">
              {user 
                ? "Affordable, competitive pricing that scales with your school" 
                : "Simple, transparent pricing that scales with your school"}
            </p>
          </div>

          <div className="max-w-6xl mx-auto">
            {pricingLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : (
              <Accordion type="single" collapsible className="w-full space-y-4">
                {/* Standalone Plans */}
                <AccordionItem value="standalone" className="border rounded-lg bg-card">
                  <AccordionTrigger className="px-6 hover:no-underline">
                    <div className="flex items-center justify-between w-full pr-4">
                      <div className="text-left">
                        <h3 className="text-xl font-semibold">Standalone School Plans</h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          Perfect for individual schools
                        </p>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-6 pb-6">
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mt-4">
                      {standalonePlans.map((plan, idx) => {
                         const planKey = plan.name.toLowerCase();
                         const standalonePrice = planKey === 'free' 
                           ? 0 
                           : ((STANDALONE_BASE_PRICES as unknown as Record<string, number>)[planKey] ?? 0);
                         return (
                        <Card key={plan.id} className="p-6 card-interactive h-[400px] flex flex-col">
                          <div className="mb-3 flex-shrink-0">
                            <h4 className="text-lg font-semibold mb-2">{plan.name}</h4>
                            <div className="flex items-baseline gap-1">
                              <span className="text-3xl font-bold">
                                {standalonePrice === 0 ? "Free" : `KES ${standalonePrice.toLocaleString()}`}
                              </span>
                              {standalonePrice > 0 && (
                                <span className="text-muted-foreground text-sm">/month</span>
                              )}
                            </div>
                          </div>
                          <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-2 min-h-0">
                            {Object.entries(plan.features || {}).slice(0, 4).map(([key, value]) => (
                              <div key={key} className="flex items-start gap-2">
                                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-success" />
                                <span className="text-sm">{getFeatureDisplay(key, value)}</span>
                              </div>
                            ))}
                            {Object.keys(plan.features || {}).length > 4 && (
                              <Collapsible 
                                open={expandedPlan === `standalone-${plan.id}`}
                                onOpenChange={(open) => setExpandedPlan(open ? `standalone-${plan.id}` : null)}
                              >
                                <CollapsibleContent className="space-y-2 mt-2">
                                  {Object.entries(plan.features || {}).slice(4).map(([key, value]) => (
                                    <div key={key} className="flex items-start gap-2">
                                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-success" />
                                      <span className="text-sm">{getFeatureDisplay(key, value)}</span>
                                    </div>
                                  ))}
                                </CollapsibleContent>
                                <CollapsibleTrigger className="flex items-center gap-1 text-xs text-primary hover:underline w-full mt-2">
                                  {expandedPlan === `standalone-${plan.id}` ? (
                                    <>
                                      <ChevronDown className="h-3 w-3 rotate-180" />
                                      Show less
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown className="h-3 w-3" />
                                      +{Object.keys(plan.features || {}).length - 4} more
                                    </>
                                  )}
                                </CollapsibleTrigger>
                              </Collapsible>
                            )}
                          </div>
                          <Button 
                            className="w-full mt-3 flex-shrink-0"
                            onClick={() => navigate("/school-admin/signup")}
                          >
                            {standalonePrice === 0 ? "Start Free" : "Get Started"}
                          </Button>
                        </Card>
                        );
                      })}
                    </div>
                  </AccordionContent>
                </AccordionItem>

                {/* Group/Organization Plans */}
                <AccordionItem value="group" className="border rounded-lg bg-card">
                  <AccordionTrigger className="px-6 hover:no-underline">
                    <div className="flex items-center justify-between w-full pr-4">
                      <div className="text-left">
                        <h3 className="text-xl font-semibold">Group & Network Plans</h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          For school groups, networks, and multi-tenant organizations
                        </p>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-6 pb-6">
                    <div className="mb-3 px-2 py-2 bg-muted/50 rounded-md text-sm text-muted-foreground">
                      <strong>Group pricing shown.</strong> Volume discounts available for multiple schools. Contact sales for custom quotes.
                    </div>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mt-4">
                       {groupPlans.map((plan, idx) => {
                        const planKey = plan.name.toLowerCase();
                        const groupPrice = groupPricing[planKey] || 0;
                        return (
                          <Card key={`group-${plan.id}`} className="p-6 card-interactive h-[400px] flex flex-col">
                            <div className="mb-3 flex-shrink-0">
                              <h4 className="text-lg font-semibold mb-2">{plan.name}</h4>
                              <div className="flex items-baseline gap-1">
                                <span className="text-3xl font-bold">
                                  {groupPrice === 0 ? "Contact Sales" : `KES ${groupPrice.toLocaleString()}`}
                                </span>
                                {groupPrice > 0 && (
                                  <span className="text-muted-foreground text-sm">/month</span>
                                )}
                              </div>
                            </div>
                            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-2 min-h-0">
                              {Object.entries(plan.features || {}).slice(0, 4).map(([key, value]) => (
                                <div key={key} className="flex items-start gap-2">
                                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-success" />
                                  <span className="text-sm">{getFeatureDisplay(key, value)}</span>
                                </div>
                              ))}
                              {Object.keys(plan.features || {}).length > 4 && (
                                <Collapsible 
                                  open={expandedPlan === `group-${plan.id}`}
                                  onOpenChange={(open) => setExpandedPlan(open ? `group-${plan.id}` : null)}
                                >
                                  <CollapsibleContent className="space-y-2 mt-2">
                                    {Object.entries(plan.features || {}).slice(4).map(([key, value]) => (
                                      <div key={key} className="flex items-start gap-2">
                                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-success" />
                                        <span className="text-sm">{getFeatureDisplay(key, value)}</span>
                                      </div>
                                    ))}
                                  </CollapsibleContent>
                                  <CollapsibleTrigger className="flex items-center gap-1 text-xs text-primary hover:underline w-full mt-2">
                                    {expandedPlan === `group-${plan.id}` ? (
                                      <>
                                        <ChevronDown className="h-3 w-3 rotate-180" />
                                        Show less
                                      </>
                                    ) : (
                                      <>
                                        <ChevronDown className="h-3 w-3" />
                                        +{Object.keys(plan.features || {}).length - 4} more
                                      </>
                                    )}
                                  </CollapsibleTrigger>
                                </Collapsible>
                              )}
                            </div>
                            <Button 
                              className="w-full mt-3 flex-shrink-0"
                              onClick={() => navigate("/school-admin/signup")}
                            >
                              {groupPrice === 0 ? "Contact Sales" : "Get Started"}
                            </Button>
                          </Card>
                        );
                      })}
                    </div>
                  </AccordionContent>
                </AccordionItem>

                {/* Custom Plans */}
                <AccordionItem value="custom" className="border rounded-lg bg-card">
                  <AccordionTrigger className="px-6 hover:no-underline">
                    <div className="flex items-center justify-between w-full pr-4">
                      <div className="text-left">
                        <h3 className="text-xl font-semibold">Enterprise & Custom Plans</h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          Build your own plan with the features you need
                        </p>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-6 pb-6">
                    <CustomPlanBuilder />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="border-b py-24 md:py-32">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="mb-6 text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl">
              Ready to get started?
            </h2>
            <p className="mb-8 text-xl text-muted-foreground">
              Join schools across Africa using SchoolHub
            </p>
            <Button 
              size="lg" 
              className="h-12 px-8 text-base hover-glow"
              onClick={() => navigate("/school-admin/signup")}
            >
              Get Started
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-16 md:py-20">
        <div className="container mx-auto px-4">
          <div className="grid gap-8 md:grid-cols-4 max-w-6xl mx-auto md:gap-12">
            <div>
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground">
                  <GraduationCap className="h-4 w-4 text-background" />
                </div>
                <span className="font-semibold">SchoolHub</span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Modern school management for Africa
              </p>
            </div>
            <div>
              <h4 className="mb-4 text-sm font-semibold">Product</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li><a href="#features" className="hover:text-foreground transition-all duration-200 link-animated">Features</a></li>
                <li><a href="#pricing" className="hover:text-foreground transition-all duration-200 link-animated">Pricing</a></li>
                <li><a href="#features" className="hover:text-foreground transition-all duration-200 link-animated">Demo</a></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 text-sm font-semibold">Company</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li><a href="/about" className="hover:text-foreground transition-all duration-200 link-animated">About</a></li>
                <li><a href="#about" className="hover:text-foreground transition-all duration-200 link-animated">Contact</a></li>
                <li><a href="#about" className="hover:text-foreground transition-all duration-200 link-animated">Careers</a></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 text-sm font-semibold">Legal</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li><a href="/privacy" className="hover:text-foreground transition-all duration-200 link-animated">Privacy</a></li>
                <li><a href="/terms" className="hover:text-foreground transition-all duration-200 link-animated">Terms</a></li>
                <li><a href="/security-info" className="hover:text-foreground transition-all duration-200 link-animated">Security</a></li>
              </ul>
            </div>
          </div>
          <div className="mt-16 border-t pt-8 text-sm text-muted-foreground text-center max-w-6xl mx-auto">
            © 2025 SchoolHub. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
