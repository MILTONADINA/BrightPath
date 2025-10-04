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
      <nav className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-lg">
        <div className="container mx-auto px-4">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-hero shadow-glow">
                <GraduationCap className="h-6 w-6 text-white" />
              </div>
              <span className="text-xl font-bold">SchoolHub</span>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden items-center gap-8 md:flex">
              <a href="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Features
              </a>
              <a href="#pricing" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Pricing
              </a>
              <a href="#about" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                About
              </a>
              <Button variant="outline" onClick={() => navigate("/auth")}>
                Sign In
              </Button>
              <Button variant="accent" onClick={() => navigate("/auth")}>
                Get Started
              </Button>
            </div>

            {/* Mobile Menu Button */}
            <button
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="border-t bg-background p-4 md:hidden">
            <div className="flex flex-col gap-4">
              <a href="#features" className="text-sm font-medium">Features</a>
              <a href="#pricing" className="text-sm font-medium">Pricing</a>
              <a href="#about" className="text-sm font-medium">About</a>
              <Button variant="outline" className="w-full" onClick={() => navigate("/auth")}>
                Sign In
              </Button>
              <Button variant="accent" className="w-full" onClick={() => navigate("/auth")}>
                Get Started
              </Button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-hero opacity-10" />
        <div className="container relative mx-auto px-4 py-20 md:py-32">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-accent/10 px-4 py-2 text-sm font-medium text-accent">
              <Zap className="h-4 w-4" />
              Built for African Schools
            </div>
            <h1 className="mb-6 text-4xl font-bold leading-tight md:text-6xl">
              School Management
              <br />
              <span className="bg-gradient-hero bg-clip-text text-transparent">
                Made Simple & Powerful
              </span>
            </h1>
            <p className="mb-8 text-lg text-muted-foreground md:text-xl">
              From K-12 to universities - manage students, grades, fees, and more with Africa's most advanced school management system. Works offline, integrates with M-Pesa, MTN, and Airtel Money.
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button 
                size="lg" 
                variant="accent" 
                className="w-full sm:w-auto"
                onClick={() => navigate("/auth")}
              >
                Start Free Trial
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button 
                size="lg" 
                variant="outline" 
                className="w-full sm:w-auto"
                onClick={() => {
                  const demoSection = document.getElementById('features');
                  if (demoSection) {
                    demoSection.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
              >
                See Features
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              No credit card required • Free forever for up to 50 students
            </p>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="border-t bg-muted/30 py-20">
        <div className="container mx-auto px-4">
          <div className="mb-12 text-center">
            <h2 className="mb-4 text-3xl font-bold md:text-4xl">
              Everything You Need to Run Your School
            </h2>
            <p className="text-lg text-muted-foreground">
              Powerful features designed specifically for African educational institutions
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <Card key={index} className="group p-6 transition-all hover:shadow-lg hover:-translate-y-1">
                <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-gradient-hero group-hover:text-white group-hover:shadow-glow">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="mb-2 text-xl font-semibold">{feature.title}</h3>
                <p className="text-muted-foreground">{feature.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20">
        <div className="container mx-auto px-4">
          <div className="mb-12 text-center">
            <h2 className="mb-4 text-3xl font-bold md:text-4xl">
              Simple, Transparent Pricing
            </h2>
            <p className="text-lg text-muted-foreground">
              Choose the plan that fits your school's needs
            </p>
          </div>
          {pricingLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="grid gap-8 md:grid-cols-3">
              {formattedTiers.map((tier, index) => (
              <Card 
                key={index} 
                className={`relative p-8 transition-all ${
                  tier.popular 
                    ? "border-2 border-primary shadow-lg scale-105" 
                    : "hover:shadow-lg hover:-translate-y-1"
                }`}
              >
                {tier.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-gradient-accent px-4 py-1 text-sm font-medium text-white shadow-accent">
                    Most Popular
                  </div>
                )}
                <div className="mb-6">
                  <h3 className="mb-2 text-2xl font-bold">{tier.name}</h3>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-bold">{tier.price}</span>
                    <span className="text-muted-foreground">{tier.period}</span>
                  </div>
                </div>
                <ul className="mb-8 space-y-3">
                  {tier.features.map((feature, fIndex) => (
                    <li key={fIndex} className="flex items-start gap-2">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button 
                  variant={tier.popular ? "accent" : "outline"} 
                  className="w-full"
                  onClick={() => navigate("/auth")}
                >
                  {tier.cta}
                </Button>
              </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="border-t bg-gradient-hero py-20 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="mb-4 text-3xl font-bold md:text-4xl">
            Ready to Transform Your School?
          </h2>
          <p className="mb-8 text-lg opacity-90">
            Join hundreds of schools across Africa already using SchoolHub
          </p>
          <Button 
            size="lg" 
            variant="secondary"
            className="shadow-lg hover:shadow-xl"
            onClick={() => navigate("/auth")}
          >
            Get Started Free
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12">
        <div className="container mx-auto px-4">
          <div className="grid gap-8 md:grid-cols-4">
            <div>
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-hero">
                  <GraduationCap className="h-5 w-5 text-white" />
                </div>
                <span className="font-bold">SchoolHub</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Empowering education across Africa with modern technology
              </p>
            </div>
            <div>
              <h4 className="mb-4 font-semibold">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#features" className="hover:text-foreground">Features</a></li>
                <li><a href="#pricing" className="hover:text-foreground">Pricing</a></li>
                <li><a href="#features" className="hover:text-foreground">Demo</a></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 font-semibold">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#about" className="hover:text-foreground">About</a></li>
                <li><a href="#about" className="hover:text-foreground">Contact</a></li>
                <li><a href="#about" className="hover:text-foreground">Careers</a></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 font-semibold">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#about" className="hover:text-foreground">Privacy</a></li>
                <li><a href="#about" className="hover:text-foreground">Terms</a></li>
                <li><a href="#about" className="hover:text-foreground">Security</a></li>
              </ul>
            </div>
          </div>
          <div className="mt-8 border-t pt-8 text-center text-sm text-muted-foreground">
            © 2025 SchoolHub. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
