import { useState, useEffect, useRef } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { CustomPlanBuilder } from "@/components/pricing/CustomPlanBuilder";
import { STANDALONE_BASE_PRICES, GROUP_BASE_PRICES } from "@/lib/pricing/constants";
import { NavBar } from "@/components/shared/NavBar";
import { EnvironmentSetupBanner } from "@/components/setup/EnvironmentSetupBanner";
// MUI Icons
import PeopleIcon from "@mui/icons-material/People";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import BarChartIcon from "@mui/icons-material/BarChart";
import ShieldIcon from "@mui/icons-material/Shield";
import PublicIcon from "@mui/icons-material/Public";
import SchoolIcon from "@mui/icons-material/School";
import CloseIcon from "@mui/icons-material/Close";
import MenuIcon from "@mui/icons-material/Menu";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import StarIcon from "@mui/icons-material/Star";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";

// Aliases for backward compatibility with legacy icon names (now using MUI icons)
const Users = PeopleIcon;
const BookOpen = MenuBookIcon;
const CreditCard = CreditCardIcon;
const BarChart3 = BarChartIcon;
const Shield = ShieldIcon;
const Globe = PublicIcon;
const GraduationCap = SchoolIcon;
const X = CloseIcon;
const Menu = MenuIcon;
const ArrowRight = ArrowForwardIcon;
const CheckCircle2 = CheckCircleIcon;
const ChevronDown = ExpandMoreIcon;
const Star = StarIcon;
const TrendingUp = TrendingUpIcon;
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
  const [planTemplates, setPlanTemplates] = useState<Array<{
    id: string;
    name: string;
    version?: string;
    status?: string;
    features?: Record<string, unknown>;
    parameters?: Record<string, unknown>;
    pricing?: Record<string, unknown>;
    created_at?: string;
    updated_at?: string;
  }>>([]);
  const [groupPricing, setGroupPricing] = useState<Record<string, number>>({});
  const [pricingLoading, setPricingLoading] = useState(true);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const featuresRef = useRef<HTMLDivElement>(null);
  const [featuresVisible, setFeaturesVisible] = useState(false);
  const [openAccordionValue, setOpenAccordionValue] = useState<string | undefined>("");

  // Smooth scroll behavior
  useEffect(() => {
    document.documentElement.style.scrollBehavior = 'smooth';
    return () => {
      document.documentElement.style.scrollBehavior = 'auto';
    };
  }, []);

  // Handle scroll for navbar shadow
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Intersection observer for features animation
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setFeaturesVisible(true);
        }
      },
      { threshold: 0.1 }
    );

    if (featuresRef.current) {
      observer.observe(featuresRef.current);
    }

    return () => observer.disconnect();
  }, []);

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
  // Only load if user is authenticated (plan_templates requires auth)
  useEffect(() => {
    const loadData = async () => {
      try {
        // Check if user is authenticated before querying plan_templates
        // The table has RLS that requires authentication
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        // If auth check fails or user is not authenticated, use fallback pricing
        if (authError || !user) {
          // User not authenticated - use fallback pricing
          // Set group pricing from centralized constants
          const pricingMap: Record<string, number> = {
            free: 0,
            bronze: GROUP_BASE_PRICES.bronze,
            silver: GROUP_BASE_PRICES.silver,
            gold: GROUP_BASE_PRICES.gold,
            platinum: GROUP_BASE_PRICES.platinum,
          };
          setGroupPricing(pricingMap);
          setPricingLoading(false);
          return;
        }

        // Only query plan_templates if user is authenticated
        // Use try-catch to handle any permission errors gracefully
        try {
          const { data: templates, error: templatesError } = await supabase
            .from('plan_templates')
            .select('id, name, version, status, features, parameters, pricing, created_at, updated_at')
            .eq('status', 'active')
            .order('pricing->base_monthly', { ascending: true });

          if (templatesError) {
            // If error is permission denied, use fallback silently
            if (templatesError.code === '42501' || templatesError.message.includes('permission denied')) {
              // Silently use fallback - don't log to console to avoid noise
              const pricingMap: Record<string, number> = {
                free: 0,
                bronze: GROUP_BASE_PRICES.bronze,
                silver: GROUP_BASE_PRICES.silver,
                gold: GROUP_BASE_PRICES.gold,
                platinum: GROUP_BASE_PRICES.platinum,
              };
              setGroupPricing(pricingMap);
              setPricingLoading(false);
              return;
            }
            throw templatesError;
          }

          setPlanTemplates(templates || []);
        } catch (queryError) {
          // Silently fallback if query fails for any reason
          const pricingMap: Record<string, number> = {
            free: 0,
            bronze: GROUP_BASE_PRICES.bronze,
            silver: GROUP_BASE_PRICES.silver,
            gold: GROUP_BASE_PRICES.gold,
            platinum: GROUP_BASE_PRICES.platinum,
          };
          setGroupPricing(pricingMap);
          setPricingLoading(false);
          return;
        }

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
        // Graceful fallback - use default pricing if anything fails
        // Don't log to console to avoid noise for unauthenticated users
        const pricingMap: Record<string, number> = {
          free: 0,
          bronze: GROUP_BASE_PRICES.bronze,
          silver: GROUP_BASE_PRICES.silver,
          gold: GROUP_BASE_PRICES.gold,
          platinum: GROUP_BASE_PRICES.platinum,
        };
        setGroupPricing(pricingMap);
      } finally {
        setPricingLoading(false);
      }
    };
    loadData();
  }, []);

  const getFeatureDisplay = (featureKey: string, featureValue: unknown) => {
    if (typeof featureValue === 'string') {
      return featureKey.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase());
    }
    return featureKey.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase());
  };

  // Default plans for unauthenticated users
  const defaultPlans = [
    {
      id: 'free',
      name: 'Free',
      features: {
        students: 'Up to 50 students',
        staff: 'Up to 10 staff',
        attendance: 'Basic attendance tracking',
        invoices: 'Basic invoice creation',
        email: 'Email communication (500/month)',
        storage: '5GB storage',
        analytics: 'Basic analytics',
      },
      pricing: { base_monthly: 0 },
    },
    {
      id: 'basic',
      name: 'Basic',
      features: {
        students: 'Up to 500 students',
        staff: 'Up to 50 staff',
        attendance: 'Full attendance with reports',
        invoices: 'Full invoice management',
        sms: 'SMS communication (500/month)',
        payments: 'M-Pesa/Airtel/MTN integration',
        storage: '20GB storage',
        analytics: 'Attendance & finance reports',
      },
      pricing: { base_monthly: STANDALONE_BASE_PRICES.basic },
    },
    {
      id: 'pro',
      name: 'Pro',
      features: {
        students: 'Up to 2,000 students',
        staff: 'Up to 200 staff',
        attendance: 'Advanced attendance analytics',
        invoices: 'Full financial management',
        sms: 'Unlimited SMS',
        whatsapp: 'WhatsApp integration',
        payments: 'All payment methods',
        storage: '100GB storage',
        analytics: 'Advanced analytics & trends',
        reports: 'Report card generation',
        timetable: 'Timetable management',
        library: 'Library & inventory modules',
      },
      pricing: { base_monthly: STANDALONE_BASE_PRICES.pro },
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      features: {
        students: 'Unlimited students',
        staff: 'Unlimited staff',
        attendance: 'All attendance features',
        invoices: 'Full financial suite',
        sms: 'Unlimited SMS',
        whatsapp: 'WhatsApp integration',
        payments: 'All payment methods',
        storage: '500GB+ storage',
        analytics: 'Full analytics suite',
        reports: 'Custom report types',
        integrations: 'Custom integrations & APIs',
        support: '24/7 phone support',
        security: 'Advanced security features',
      },
      pricing: { base_monthly: STANDALONE_BASE_PRICES.enterprise },
    },
  ];

  // Use plan templates if available, otherwise use default plans
  const standalonePlans = planTemplates.length > 0
    ? planTemplates.filter(p => !p.name.toLowerCase().includes('custom'))
    : defaultPlans;
  const groupPlans = planTemplates.length > 0
    ? planTemplates.filter(p => !p.name.toLowerCase().includes('custom'))
    : defaultPlans;
  return (
    <div className="min-h-screen bg-background">
      <h1 className="sr-only">SchoolHub - Modern School Management for Africa</h1>
      {/* Development Mode Banner */}
      <EnvironmentSetupBanner />
      {/* Navigation */}
      <NavBar scrolled={scrolled}>
        <div className="container mx-auto px-4 sm:px-6">
          <div className="flex h-18 sm:h-16 items-center justify-between">
            <div className="flex items-center gap-3 sm:gap-2">
              <div className="flex h-10 w-10 sm:h-7 sm:w-7 items-center justify-center rounded-md bg-foreground">
                <GraduationCap className="h-6 w-6 sm:h-4 sm:w-4 text-background" />
              </div>
              <span className="text-lg sm:text-base font-semibold">SchoolHub</span>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden items-center gap-5 lg:gap-6 md:flex">
              <a href="#features" className="text-base sm:text-sm text-muted-foreground hover:text-foreground transition-all duration-200 hover-lift min-h-[44px] flex items-center">
                Features
              </a>
              <a href="#pricing" className="text-base sm:text-sm text-muted-foreground hover:text-foreground transition-all duration-200 hover-lift min-h-[44px] flex items-center">
                Pricing
              </a>
              <a href="#about" className="text-base sm:text-sm text-muted-foreground hover:text-foreground transition-all duration-200 hover-lift min-h-[44px] flex items-center">
                About
              </a>
              <Button variant="ghost" size="sm" onClick={() => navigate("/auth")} className="hover-scale min-h-[48px] sm:min-h-[44px]">
                Sign in
              </Button>
              <Button size="sm" onClick={() => navigate("/school-admin/signup")} className="hover-glow min-h-[48px] sm:min-h-[44px]">
                Sign up
              </Button>
            </div>

            {/* Mobile Menu Button */}
            <button
              className="md:hidden min-h-[48px] min-w-[48px] flex items-center justify-center touch-manipulation"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-7 w-7 sm:h-5 sm:w-5" /> : <Menu className="h-7 w-7 sm:h-5 sm:w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="border-t bg-background p-5 sm:p-4 md:hidden relative z-50">
            <div className="flex flex-col gap-3 sm:gap-2">
              <a href="#features" className="text-lg sm:text-sm py-4 sm:py-3 min-h-[56px] sm:min-h-[44px] flex items-center touch-manipulation" onClick={() => setMobileMenuOpen(false)}>Features</a>
              <a href="#pricing" className="text-lg sm:text-sm py-4 sm:py-3 min-h-[56px] sm:min-h-[44px] flex items-center touch-manipulation" onClick={() => setMobileMenuOpen(false)}>Pricing</a>
              <a href="#about" className="text-lg sm:text-sm py-4 sm:py-3 min-h-[56px] sm:min-h-[44px] flex items-center touch-manipulation" onClick={() => setMobileMenuOpen(false)}>About</a>
              <Button variant="ghost" size="sm" className="w-full justify-start min-h-[56px] sm:min-h-[44px] text-lg sm:text-base touch-manipulation" onClick={() => { navigate("/auth"); setMobileMenuOpen(false); }}>
                Sign in
              </Button>
              <Button size="sm" className="w-full min-h-[56px] sm:min-h-[44px] text-lg sm:text-base touch-manipulation" onClick={() => { navigate("/school-admin/signup"); setMobileMenuOpen(false); }}>
                Sign up
              </Button>
            </div>
          </div>
        )}
      </NavBar>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b bg-gradient-to-b from-background via-background to-muted/20">
        <div className="absolute inset-0 bg-grid-pattern opacity-[0.02]" />
        <div className="container relative mx-auto px-4 sm:px-6 py-16 sm:py-20 md:py-32 lg:py-40">
          <div className="mx-auto max-w-6xl text-center">
            <div className="space-y-6 sm:space-y-8 flex flex-col items-center">
              <h1 className="text-4xl sm:text-4xl md:text-5xl lg:text-7xl xl:text-8xl font-bold tracking-tight animate-fade-in leading-tight">
                Modern School
                <br className="hidden sm:block" />
                <span className="sm:inline"> </span>management for
                <br />
                <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent animate-gradient">
                  Africa
                </span>
              </h1>
              <p className="max-w-2xl text-lg sm:text-lg md:text-xl lg:text-2xl text-muted-foreground animate-fade-in leading-relaxed px-4" style={{ animationDelay: '0.1s' }}>
                Complete platform for student records, academic tracking, fee management,
                and real-time analytics. Built for reliability, works offline.
              </p>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center justify-center animate-fade-in w-full sm:w-auto px-4" style={{ animationDelay: '0.2s' }}>
                <Button
                  size="lg"
                  className="h-16 sm:h-14 px-10 sm:px-10 text-lg sm:text-base font-semibold shadow-md hover:shadow-lg transition-all duration-200 group min-h-[64px] sm:min-h-[44px] touch-manipulation w-full sm:w-auto"
                  onClick={() => navigate("/school-admin/signup")}
                >
                  Get Started Free
                  <ArrowRight className="ml-3 sm:ml-2 h-6 w-6 sm:h-5 sm:w-5 group-hover:translate-x-1 transition-transform" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-16 sm:h-14 px-10 sm:px-10 text-lg sm:text-base font-semibold border-2 hover:bg-muted/50 transition-all duration-200 min-h-[64px] sm:min-h-[44px] touch-manipulation w-full sm:w-auto"
                  onClick={() => navigate("/auth")}
                >
                  Sign in
                </Button>
              </div>
              <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-5 sm:gap-x-8 sm:gap-y-3 text-sm sm:text-sm text-muted-foreground animate-fade-in px-4" style={{ animationDelay: '0.3s' }}>
                <span className="flex items-center gap-3 sm:gap-2 font-medium min-h-[48px] sm:min-h-0">
                  <CheckCircle2 className="h-6 w-6 sm:h-4 sm:w-4 text-success flex-shrink-0" />
                  Free up to 50 students
                </span>
                <span className="flex items-center gap-3 sm:gap-2 font-medium min-h-[48px] sm:min-h-0">
                  <CheckCircle2 className="h-6 w-6 sm:h-4 sm:w-4 text-success flex-shrink-0" />
                  No credit card required
                </span>
                <span className="flex items-center gap-3 sm:gap-2 font-medium min-h-[48px] sm:min-h-0">
                  <CheckCircle2 className="h-6 w-6 sm:h-4 sm:w-4 text-success flex-shrink-0" />
                  Works offline
                </span>
              </div>

              {/* Trust indicators */}
              <div className="mt-10 sm:mt-12 grid grid-cols-3 gap-6 sm:gap-8 md:gap-12 animate-fade-in w-full px-4" style={{ animationDelay: '0.4s' }}>
                <div className="text-center">
                  <div className="text-3xl sm:text-3xl md:text-4xl font-bold text-foreground mb-2 sm:mb-1">500+</div>
                  <div className="text-sm sm:text-sm text-muted-foreground">Schools</div>
                </div>
                <div className="text-center border-x border-border">
                  <div className="text-3xl sm:text-3xl md:text-4xl font-bold text-foreground mb-2 sm:mb-1">50K+</div>
                  <div className="text-sm sm:text-sm text-muted-foreground">Students</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl sm:text-3xl md:text-4xl font-bold text-foreground mb-2 sm:mb-1">99.9%</div>
                  <div className="text-sm sm:text-sm text-muted-foreground">Uptime</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" ref={featuresRef} className="border-b py-12 sm:py-16 md:py-24 lg:py-32">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="mb-12 sm:mb-12 md:mb-16 max-w-3xl mx-auto text-center">
            <h2 className="mb-4 sm:mb-4 text-3xl sm:text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight">
              Everything you need
            </h2>
            <p className="text-lg sm:text-lg md:text-xl text-muted-foreground px-4">
              Complete school management tools built for African institutions
            </p>
          </div>
          <div className="grid gap-6 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto">
            {features.map((feature, index) => (
              <div
                key={index}
                className={`group bg-card border rounded-xl sm:rounded-xl p-8 sm:p-8 transition-all duration-500 hover:shadow-xl hover:-translate-y-1 sm:hover:-translate-y-2 cursor-pointer touch-manipulation ${featuresVisible ? 'animate-fade-in' : 'opacity-0'
                  }`}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="mb-6 sm:mb-6 inline-flex items-center justify-center h-16 w-16 sm:h-14 sm:w-14 rounded-xl sm:rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-110 group-hover:rotate-3 pointer-events-none">
                  <feature.icon className="h-8 w-8 sm:h-7 sm:w-7 pointer-events-none" />
                </div>
                <h3 className="mb-3 sm:mb-3 text-xl sm:text-lg font-semibold">{feature.title}</h3>
                <p className="text-base sm:text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="border-b py-12 sm:py-16 md:py-24 lg:py-32">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="mb-12 sm:mb-12 md:mb-16 max-w-3xl mx-auto text-center">
            <h2 className="mb-4 sm:mb-4 text-3xl sm:text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight">
              Pricing
            </h2>
            <p className="text-lg sm:text-lg md:text-xl text-muted-foreground px-4">
              {user
                ? "Affordable, competitive pricing that scales with your school"
                : "Simple, transparent pricing that scales with your school"}
            </p>
          </div>

          <div className="max-w-6xl mx-auto">
            {pricingLoading ? (
              <div className="flex justify-center py-12">
                <CircularProgress className="h-8 w-8 animate-spin" />
              </div>
            ) : (
              <Accordion
                type="single"
                collapsible
                className="w-full space-y-4"
                value={openAccordionValue}
                onValueChange={setOpenAccordionValue}
              >
                {/* Standalone Plans */}
                <AccordionItem value="standalone" className="border rounded-lg bg-card">
                  <AccordionTrigger className="px-6 hover:no-underline" aria-label="Standalone School Plans - Perfect for individual schools">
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
                        const planKey = plan.name.toLowerCase() as keyof typeof STANDALONE_BASE_PRICES;
                        const standalonePrice = planKey === 'free'
                          ? 0
                          : (STANDALONE_BASE_PRICES[planKey] ?? 0);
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
                  <AccordionTrigger className="px-6 hover:no-underline" aria-label="Group & Network Plans - For school groups, networks, and multi-tenant organizations">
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
                  <AccordionTrigger className="px-6 hover:no-underline" aria-label="Enterprise & Custom Plans - Build your own plan with the features you need">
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

      {/* Social Proof Section */}
      <section className="border-b py-24 md:py-32 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="mb-16 text-center">
            <h2 className="mb-4 text-3xl font-bold tracking-tight md:text-4xl">
              Trusted by schools across Africa
            </h2>
            <p className="text-lg text-muted-foreground">
              See what educators are saying about SchoolHub
            </p>
          </div>
          <div className="grid gap-8 md:grid-cols-3 max-w-6xl mx-auto">
            {[
              {
                name: "Dr. Amina Okafor",
                role: "Principal, Lagos International School",
                content: "SchoolHub transformed how we manage our 800+ students. The offline capability is a game-changer for our region.",
                rating: 5
              },
              {
                name: "John Kamau",
                role: "Administrator, Nairobi Academy",
                content: "The fee management with M-Pesa integration saved us countless hours. Student tracking is seamless and intuitive.",
                rating: 5
              },
              {
                name: "Sarah Ndlovu",
                role: "Finance Director, Cape Town College",
                content: "Best investment we've made. The analytics help us make data-driven decisions. Support team is exceptional.",
                rating: 5
              }
            ].map((testimonial, index) => (
              <Card key={index} className="p-6 hover:shadow-lg transition-all duration-300 animate-fade-in" style={{ animationDelay: `${index * 100}ms` }}>
                <div className="flex gap-1 mb-4">
                  {Array.from({ length: testimonial.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-warning text-warning" />
                  ))}
                </div>
                <p className="text-sm text-muted-foreground mb-6 leading-relaxed italic">
                  "{testimonial.content}"
                </p>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-sm font-semibold text-primary">
                      {testimonial.name.split(' ').map(n => n[0]).join('')}
                    </span>
                  </div>
                  <div>
                    <div className="font-semibold text-sm">{testimonial.name}</div>
                    <div className="text-xs text-muted-foreground">{testimonial.role}</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="border-b py-24 md:py-32 bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
              <TrendingUp className="h-4 w-4" />
              Join 500+ schools already using SchoolHub
            </div>
            <h2 className="mb-6 text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl">
              Ready to transform your school?
            </h2>
            <p className="mb-10 text-xl text-muted-foreground max-w-2xl mx-auto">
              Start free today. No credit card required. Set up in minutes.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                size="lg"
                type="button"
                className="h-14 px-10 text-base font-semibold shadow-md hover:shadow-lg transition-all duration-200 group min-h-[56px] touch-manipulation"
                onClick={() => navigate("/school-admin/signup")}
              >
                Start Free Trial
                <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                type="button"
                className="h-14 px-10 text-base font-semibold border-2 min-h-[56px] touch-manipulation"
                onClick={() => {
                  const element = document.getElementById('pricing');
                  element?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                View Pricing
              </Button>
            </div>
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
                <li><a href="/contact?type=demo" className="hover:text-foreground transition-all duration-200 link-animated">Demo</a></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 text-sm font-semibold">Company</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li><a href="/about" className="hover:text-foreground transition-all duration-200 link-animated">About</a></li>
                <li><a href="/contact" className="hover:text-foreground transition-all duration-200 link-animated">Contact</a></li>
                <li><a href="/contact?type=careers" className="hover:text-foreground transition-all duration-200 link-animated">Careers</a></li>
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
