import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePricingTiers } from "@/hooks/usePricingTiers";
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
  X
} from "lucide-react";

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

  // Format pricing tiers from database
  const formattedTiers = pricingTiers?.map((tier, idx) => ({
    name: tier.display_name,
    price: `${tier.currency} ${tier.price_monthly.toLocaleString()}`,
    period: "/month",
    features: (Array.isArray(tier.features) ? tier.features : []) as string[],
    cta: tier.price_monthly === 0 ? "Start Free" : 
         idx === 1 ? "Get Started" : "Contact Sales",
    popular: idx === 1, // Middle tier is popular
    maxStudents: tier.max_students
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
          <div className="mb-20 max-w-2xl mx-auto text-center">
            <h2 className="mb-4 text-4xl font-bold tracking-tight md:text-5xl">
              Pricing
            </h2>
            <p className="text-xl text-muted-foreground">
              Simple, transparent pricing that scales with your school
            </p>
          </div>
          {pricingLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-3 max-w-5xl mx-auto">
              {formattedTiers.map((tier, index) => (
              <div 
                key={index} 
                className={`group rounded-lg border bg-card p-8 transition-all hover:shadow-lg ${
                  tier.popular ? "border-foreground shadow-md" : ""
                }`}
              >
                <div className="mb-8">
                  <h3 className="mb-1 text-lg font-semibold">{tier.name}</h3>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-bold tracking-tight">{tier.price}</span>
                    <span className="text-muted-foreground">{tier.period}</span>
                  </div>
                </div>
                <ul className="mb-8 space-y-3">
                  {tier.features.map((feature, fIndex) => (
                    <li key={fIndex} className="flex items-start gap-3 text-sm">
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button 
                  variant={tier.popular ? "default" : "outline"} 
                  className="w-full"
                  onClick={() => navigate("/school-admin/signup")}
                >
                  Sign up
                </Button>
              </div>
              ))}
            </div>
          )}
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
