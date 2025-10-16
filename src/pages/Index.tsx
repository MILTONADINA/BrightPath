import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePricingTiers } from "@/hooks/usePricingTiers";
import { CustomPlanBuilder } from "@/components/pricing/CustomPlanBuilder";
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

const Index = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { data: pricingTiers, isLoading: pricingLoading } = usePricingTiers();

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

  // Format pricing tiers from database and separate by type
  const standalonePlans = pricingTiers?.filter(tier => 
    !tier.name.toLowerCase().includes('group') && 
    !tier.name.toLowerCase().includes('network')
  ).map((tier, idx) => ({
    name: tier.display_name,
    price: tier.price_monthly === 0 ? "Free" : `${tier.currency} ${tier.price_monthly.toLocaleString()}`,
    period: tier.price_monthly === 0 ? "" : "/month",
    features: (Array.isArray(tier.features) ? tier.features : []) as string[],
    cta: tier.price_monthly === 0 ? "Start Free" : "Get Started",
    popular: idx === 1, // Middle tier is popular
    maxStudents: tier.max_students,
    isCustom: tier.name.toLowerCase().includes('custom') || tier.name.toLowerCase().includes('enterprise')
  })) || [];

  const groupPlans = pricingTiers?.filter(tier => 
    tier.name.toLowerCase().includes('group') || 
    tier.name.toLowerCase().includes('network')
  ).map((tier, idx) => ({
    name: tier.display_name,
    price: tier.price_monthly === 0 ? "Contact Sales" : `${tier.currency} ${tier.price_monthly.toLocaleString()}`,
    period: tier.price_monthly === 0 ? "" : "/school/month",
    features: (Array.isArray(tier.features) ? tier.features : []) as string[],
    cta: "Contact Sales",
    popular: false,
    maxStudents: tier.max_students,
    isCustom: false
  })) || [];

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
              <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Features
              </a>
              <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Pricing
              </a>
              <a href="#about" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                About
              </a>
              <Button variant="ghost" size="sm" onClick={() => navigate("/auth")}>
                Sign in
              </Button>
              <Button size="sm" onClick={() => navigate("/school-admin/signup")}>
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
          <div className="mx-auto max-w-5xl text-center">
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
                  className="h-12 px-8 text-base"
                  onClick={() => navigate("/school-admin/signup")}
                >
                  Sign up
                </Button>
                <Button 
                  size="lg" 
                  variant="outline"
                  className="h-12 px-8 text-base"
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
          <div className="mb-20 max-w-2xl mx-auto text-center">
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
                className="group bg-background p-8 transition-colors hover:bg-muted/50"
              >
                <feature.icon className="mb-6 h-8 w-8 text-muted-foreground transition-colors group-hover:text-foreground" />
                <h3 className="mb-3 text-lg font-semibold">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="border-b py-24 md:py-32">
        <div className="container mx-auto px-4">
          <div className="mb-12 max-w-2xl mx-auto text-center">
            <h2 className="mb-4 text-4xl font-bold tracking-tight md:text-5xl">
              Pricing
            </h2>
            <p className="text-xl text-muted-foreground">
              {user 
                ? "Affordable, competitive pricing that scales with your school" 
                : "Simple, transparent pricing that scales with your school"}
            </p>
          </div>

          <div className="max-w-4xl mx-auto">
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
                      {standalonePlans.map((tier, index) => (
                        <Card key={index} className="p-6 hover:shadow-lg transition-shadow">
                          <div className="mb-6">
                            <h4 className="text-lg font-semibold mb-2">{tier.name}</h4>
                            <div className="flex items-baseline gap-1">
                              <span className="text-3xl font-bold">{tier.price}</span>
                              {tier.period && (
                                <span className="text-muted-foreground text-sm">{tier.period}</span>
                              )}
                            </div>
                            {tier.maxStudents && (
                              <p className="text-sm text-muted-foreground mt-2">
                                Up to {tier.maxStudents.toLocaleString()} students
                              </p>
                            )}
                          </div>
                          <ul className="space-y-2 mb-6">
                            {tier.features.map((feature, fIndex) => (
                              <li key={fIndex} className="flex items-start gap-2 text-sm">
                                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-success" />
                                <span>{feature}</span>
                              </li>
                            ))}
                          </ul>
                          <Button 
                            variant={tier.popular ? "default" : "outline"}
                            className="w-full"
                            onClick={() => navigate("/school-admin/signup")}
                          >
                            {tier.cta}
                          </Button>
                        </Card>
                      ))}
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
                    {groupPlans.length > 0 ? (
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mt-4">
                        {groupPlans.map((tier, index) => (
                          <Card key={index} className="p-6 hover:shadow-lg transition-shadow">
                            <div className="mb-6">
                              <h4 className="text-lg font-semibold mb-2">{tier.name}</h4>
                              <div className="flex items-baseline gap-1">
                                <span className="text-3xl font-bold">{tier.price}</span>
                                {tier.period && (
                                  <span className="text-muted-foreground text-sm">{tier.period}</span>
                                )}
                              </div>
                              {tier.maxStudents && (
                                <p className="text-sm text-muted-foreground mt-2">
                                  Up to {tier.maxStudents.toLocaleString()} students per school
                                </p>
                              )}
                            </div>
                            <ul className="space-y-2 mb-6">
                              {tier.features.map((feature, fIndex) => (
                                <li key={fIndex} className="flex items-start gap-2 text-sm">
                                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-success" />
                                  <span>{feature}</span>
                                </li>
                              ))}
                            </ul>
                            <Button 
                              variant="outline"
                              className="w-full"
                              onClick={() => navigate("/school-admin/signup")}
                            >
                              {tier.cta}
                            </Button>
                          </Card>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-4">
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                          {[
                            { name: "Group Silver", price: "KES 12,000", period: "/school/month", features: ["Up to 500 students per school","3-5 schools","Centralized reporting","Shared resources","Priority support"], maxStudents: 500, cta: "Get Started" },
                            { name: "Group Gold", price: "KES 28,000", period: "/school/month", features: ["Up to 2,000 students per school","6-10 schools","Advanced analytics","Custom integrations","Dedicated support"], maxStudents: 2000, cta: "Get Started" },
                            { name: "Group Platinum", price: "KES 50,000", period: "/school/month", features: ["Unlimited students","10+ schools","Full customization","API access","24/7 premium support"], maxStudents: null, cta: "Contact Sales" }
                          ].map((tier, index) => (
                            <Card key={index} className="p-6 hover:shadow-lg transition-shadow">
                              <div className="mb-6">
                                <h4 className="text-lg font-semibold mb-2">{tier.name}</h4>
                                <div className="flex items-baseline gap-1">
                                  <span className="text-3xl font-bold">{tier.price}</span>
                                  <span className="text-muted-foreground text-sm">{tier.period}</span>
                                </div>
                                {tier.maxStudents && (
                                  <p className="text-sm text-muted-foreground mt-2">
                                    Up to {tier.maxStudents.toLocaleString()} students per school
                                  </p>
                                )}
                              </div>
                              <ul className="space-y-2 mb-6">
                                {tier.features.map((feature: string, fIndex: number) => (
                                  <li key={fIndex} className="flex items-start gap-2 text-sm">
                                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-success" />
                                    <span>{feature}</span>
                                  </li>
                                ))}
                              </ul>
                              <Button 
                                variant="outline"
                                className="w-full"
                                onClick={() => navigate("/school-admin/signup")}
                              >
                                {tier.cta}
                              </Button>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}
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
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="mb-6 text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl">
              Ready to get started?
            </h2>
            <p className="mb-8 text-xl text-muted-foreground">
              Join schools across Africa using SchoolHub
            </p>
            <Button 
              size="lg" 
              className="h-12 px-8 text-base"
              onClick={() => navigate("/school-admin/signup")}
            >
              Sign up
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-16 md:py-20">
        <div className="container mx-auto px-4">
          <div className="grid gap-12 md:grid-cols-4 max-w-6xl mx-auto">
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
                <li><a href="#features" className="hover:text-foreground transition-colors">Features</a></li>
                <li><a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a></li>
                <li><a href="#features" className="hover:text-foreground transition-colors">Demo</a></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 text-sm font-semibold">Company</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li><a href="/about" className="hover:text-foreground transition-colors">About</a></li>
                <li><a href="#about" className="hover:text-foreground transition-colors">Contact</a></li>
                <li><a href="#about" className="hover:text-foreground transition-colors">Careers</a></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 text-sm font-semibold">Legal</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li><a href="/privacy" className="hover:text-foreground transition-colors">Privacy</a></li>
                <li><a href="/terms" className="hover:text-foreground transition-colors">Terms</a></li>
                <li><a href="/security-info" className="hover:text-foreground transition-colors">Security</a></li>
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
