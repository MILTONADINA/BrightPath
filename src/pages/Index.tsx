import { useState, useEffect, useRef } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { backendApi } from "@/lib/api/backendApi";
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
import Box from "@mui/material/Box";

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

        // Only query plan templates if user is authenticated
        // Use try-catch to handle any permission errors gracefully
        try {
          const { data: templates } = await backendApi.get('/plan-templates', {
            params: { status: 'active' },
          });

          setPlanTemplates(templates || []);
        } catch (queryError: unknown) {
          // If error is permission denied or 403/401, use fallback silently
          const status = (queryError && typeof queryError === 'object' && 'response' in queryError)
            ? (queryError as { response?: { status?: number } }).response?.status
            : undefined;
          if (status === 401 || status === 403) {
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

      } catch (_error) {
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
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <h1 style={{ position: 'absolute', width: '1px', height: '1px', padding: 0, margin: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>SchoolHub - Modern School Management for Africa</h1>
      {/* Development Mode Banner */}
      <EnvironmentSetupBanner />
      {/* Navigation */}
      <NavBar scrolled={scrolled}>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', height: { xs: '72px', sm: 64 }, alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
              <Box sx={{ display: 'flex', height: { xs: '40px', sm: 28 }, width: { xs: '40px', sm: 28 }, alignItems: 'center', justifyContent: 'center', borderRadius: '6px', bgcolor: 'text.primary' }}>
                <GraduationCap sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'background.default' }} />
              </Box>
              <Box component="span" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600 }}>SchoolHub</Box>
            </Box>

            {/* Desktop Navigation */}
            <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: { xs: 2.5, lg: 3 } }}>
              <a href="#features" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', transition: 'all 150ms', minHeight: '44px', display: 'flex', alignItems: 'center', '&:hover': { color: 'text.primary' } }}>
                Features
              </a>
              <a href="#pricing" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', transition: 'all 150ms', minHeight: '44px', display: 'flex', alignItems: 'center', '&:hover': { color: 'text.primary' } }}>
                Pricing
              </a>
              <a href="#about" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', transition: 'all 150ms', minHeight: '44px', display: 'flex', alignItems: 'center', '&:hover': { color: 'text.primary' } }}>
                About
              </a>
              <Button variant="ghost" size="sm" onClick={() => navigate("/auth")} sx={{ minHeight: { sm: '44px' } }}>
                Sign in
              </Button>
              <Button size="sm" onClick={() => navigate("/school-admin/signup")} sx={{ minHeight: { sm: '44px' } }}>
                Sign up
              </Button>
            </Box>

            {/* Mobile Menu Button */}
            <button
              sx={{ display: 'flex', minHeight: '48px', minWidth: '48px', alignItems: 'center', justifyContent: 'center' }}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X sx={{ height: { sm: 20 }, width: { sm: 20 } }} /> : <Menu sx={{ height: { sm: 20 }, width: { sm: 20 } }} />}
            </button>
          </Box>
        </Box>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <Box sx={{ borderTop: 1, borderColor: 'divider', bgcolor: 'background.default', p: { xs: 2.5, sm: 2 }, position: 'relative', zIndex: 50, display: { md: 'none' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
              <a href="#features" sx={{ fontSize: { sm: '0.875rem' }, py: { sm: 1.5 }, minHeight: { sm: '44px' }, display: 'flex', alignItems: 'center' }} onClick={() => setMobileMenuOpen(false)}>Features</a>
              <a href="#pricing" sx={{ fontSize: { sm: '0.875rem' }, py: { sm: 1.5 }, minHeight: { sm: '44px' }, display: 'flex', alignItems: 'center' }} onClick={() => setMobileMenuOpen(false)}>Pricing</a>
              <a href="#about" sx={{ fontSize: { sm: '0.875rem' }, py: { sm: 1.5 }, minHeight: { sm: '44px' }, display: 'flex', alignItems: 'center' }} onClick={() => setMobileMenuOpen(false)}>About</a>
              <Button variant="ghost" size="sm" sx={{ width: '100%', justifyContent: 'flex-start', minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }} onClick={() => { navigate("/auth"); setMobileMenuOpen(false); }}>
                Sign in
              </Button>
              <Button size="sm" sx={{ width: '100%', minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }} onClick={() => { navigate("/school-admin/signup"); setMobileMenuOpen(false); }}>
                Sign up
              </Button>
            </Box>
          </Box>
        )}
      </NavBar>

      {/* Hero Section */}
      <Box component="section" sx={{ position: 'relative', overflow: 'hidden', borderBottom: 1, borderColor: 'divider', background: 'linear-gradient(to bottom, var(--background), var(--background), hsl(var(--muted) / 0.2))' }}>
        <Box sx={{ position: 'absolute', inset: 0, opacity: 0.02 }}/>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: { xs: 2, sm: 3 }, position: 'relative', py: { xs: 8, lg: 20 } }}>
          <Box sx={{ mx: 'auto', maxWidth: '72rem', textAlign: 'center' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 4 }, alignItems: 'center' }}>
              <Box component="h1" sx={{ fontSize: { sm: '2.25rem', md: '3rem', lg: '4.5rem', xl: '6rem' }, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2 }}>
                Modern School
                <br sx={{ display: { sm: 'block' } }} />
                <Box component="span" sx={{ display: { sm: 'inline' } }}> </Box>management for
                <br />
                <Box component="span" sx={{ background: 'linear-gradient(to right, hsl(var(--primary)), hsl(var(--accent)), hsl(var(--primary)))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                  Africa
                </Box>
              </Box>
              <Box component="p" sx={{ maxWidth: '2xl', fontSize: { lg: '1.5rem' }, color: 'text.secondary', px: 2, lineHeight: 1.6 }}>
                Complete platform for student records, academic tracking, fee management,
                and real-time analytics. Built for reliability, works offline.
              </Box>
              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, gap: 2, justifyContent: 'center', width: { xs: '100%', sm: 'auto' }, px: 2 }}>
                <Button
                  size="lg"
                  sx={{ height: { sm: 56 }, px: { sm: 5 }, fontSize: { sm: '1rem' }, fontWeight: 600, boxShadow: 2, transition: 'all 150ms', minHeight: { sm: '44px' }, width: { sm: 'auto' } }}
                  onClick={() => navigate("/school-admin/signup")}
                >
                  Get Started Free
                  <ArrowRight sx={{ ml: { sm: 1 }, height: { sm: 20 }, width: { sm: 20 } }} />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  sx={{ height: { sm: 56 }, px: { sm: 5 }, fontSize: { sm: '1rem' }, fontWeight: 600, transition: 'all 150ms', minHeight: { sm: '44px' }, width: { sm: 'auto' }, border: '2px solid' }}
                  onClick={() => navigate("/auth")}
                >
                  Sign in
                </Button>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 2.5, fontSize: '0.875rem', color: 'text.secondary', px: 2 }}>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontWeight: 500 }}>
                  <CheckCircle2 sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main', flexShrink: 0 }} />
                  Free up to 50 students
                </Box>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontWeight: 500 }}>
                  <CheckCircle2 sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main', flexShrink: 0 }} />
                  No credit card required
                </Box>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontWeight: 500 }}>
                  <CheckCircle2 sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main', flexShrink: 0 }} />
                  Works offline
                </Box>
              </Box>

              {/* Trust indicators */}
              <Box sx={{ mt: { xs: 5, sm: 6 }, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: { xs: 3, md: 6 }, width: '100%', px: 2 }}>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: { xs: '1.875rem', md: '2.25rem' }, fontWeight: 700, color: 'text.primary', mb: { xs: 1, sm: 0.5 } }}>500+</Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Schools</Box>
                </Box>
                <Box sx={{ textAlign: 'center', borderLeft: 1, borderRight: 1, borderColor: 'divider' }}>
                  <Box sx={{ fontSize: { xs: '1.875rem', md: '2.25rem' }, fontWeight: 700, color: 'text.primary', mb: { xs: 1, sm: 0.5 } }}>50K+</Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Students</Box>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: { xs: '1.875rem', md: '2.25rem' }, fontWeight: 700, color: 'text.primary', mb: { xs: 1, sm: 0.5 } }}>99.9%</Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Uptime</Box>
                </Box>
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Features Grid */}
      <Box component="section" id="features" ref={featuresRef} sx={{ borderBottom: 1, borderColor: 'divider', py: { lg: 16 } }}>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: { xs: 2, sm: 3 } }}>
          <Box sx={{ mb: { xs: 6, md: 8 }, maxWidth: '48rem', mx: 'auto', textAlign: 'center' }}>
            <Box component="h2" sx={{ mb: { sm: 2 }, fontSize: { md: '2.25rem', lg: '3rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
              Everything you need
            </Box>
            <Box component="p" sx={{ fontSize: { md: '1.25rem' }, color: 'text.secondary', px: 2 }}>
              Complete school management tools built for African institutions
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, 1fr)' }, maxWidth: '72rem', mx: 'auto' }}>
            {features.map((feature, index) => (
              <Box
                key={index}
                sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: '12px', p: { xs: 4, sm: 4 }, transition: 'all 500ms', '&:hover': { boxShadow: 6 }, cursor: 'pointer', opacity: featuresVisible ? 1 : 0 }}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <Box sx={{ mb: 3, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: { xs: '64px', sm: 56 }, width: { xs: '64px', sm: 56 }, borderRadius: { xs: '12px', sm: 3 }, bgcolor: 'primary.50', color: 'primary.main', pointerEvents: 'none', transition: 'all 150ms' }}>
                  <feature.icon sx={{ height: { sm: 28 }, width: { sm: 28 }, pointerEvents: 'none' }} />
                </Box>
                <Box component="h3" sx={{ mb: { sm: 1.5 }, fontSize: { sm: '1.125rem' }, fontWeight: 600 }}>{feature.title}</Box>
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', lineHeight: 1.6 }}>{feature.description}</Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>

      {/* Pricing Section */}
      <Box component="section" id="pricing" sx={{ borderBottom: 1, borderColor: 'divider', py: { lg: 16 } }}>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: { xs: 2, sm: 3 } }}>
          <Box sx={{ mb: { xs: 6, md: 8 }, maxWidth: '48rem', mx: 'auto', textAlign: 'center' }}>
            <Box component="h2" sx={{ mb: { sm: 2 }, fontSize: { md: '2.25rem', lg: '3rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
              Pricing
            </Box>
            <Box component="p" sx={{ fontSize: { md: '1.25rem' }, color: 'text.secondary', px: 2 }}>
              {user
                ? "Affordable, competitive pricing that scales with your school"
                : "Simple, transparent pricing that scales with your school"}
            </Box>
          </Box>

          <Box sx={{ maxWidth: '72rem', mx: 'auto' }}>
            {pricingLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
              </Box>
            ) : (
              <Accordion
                type="single"
                collapsible
                sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}
                value={openAccordionValue}
                onValueChange={setOpenAccordionValue}
              >
                {/* Standalone Plans */}
                <AccordionItem value="standalone" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
                  <AccordionTrigger sx={{ px: 3 }} aria-label="Standalone School Plans - Perfect for individual schools">
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', pr: 2 }}>
                      <Box sx={{ textAlign: 'left' }}>
                        <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>Standalone School Plans</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                          Perfect for individual schools
                        </Box>
                      </Box>
                    </Box>
                  </AccordionTrigger>
                  <AccordionContent sx={{ px: 3, pb: 3 }}>
                    <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
                      {standalonePlans.map((plan, _idx) => {
                        const planKey = plan.name.toLowerCase() as keyof typeof STANDALONE_BASE_PRICES;
                        const standalonePrice = planKey === 'free'
                          ? 0
                          : (STANDALONE_BASE_PRICES[planKey] ?? 0);
                        return (
                          <Card key={plan.id} sx={{ p: 3, height: '400px', display: 'flex', flexDirection: 'column', transition: 'all 150ms', '&:hover': { boxShadow: 3 } }}>
                            <Box sx={{  flexShrink: 0 ,  mb: 1.5  }}>
                              <Box component="h4" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>{plan.name}</Box>
                              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
                                <Box component="span" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
                                  {standalonePrice === 0 ? "Free" : `KES ${standalonePrice.toLocaleString()}`}
                                </Box>
                                {standalonePrice > 0 && (
                                  <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>/month</Box>
                                )}
                              </Box>
                            </Box>
                            <Box sx={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1, pr: 1, minHeight: 0 }}>
                              {Object.entries(plan.features || {}).slice(0, 4).map(([key, value]) => (
                                <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                  <CheckCircle2 sx={{ height: 16, width: 16, flexShrink: 0, mt: 0.25, color: 'success.main' }} />
                                  <Box component="span" sx={{ fontSize: '0.875rem' }}>{getFeatureDisplay(key, value)}</Box>
                                </Box>
                              ))}
                              {Object.keys(plan.features || {}).length > 4 && (
                                <Collapsible
                                  open={expandedPlan === `standalone-${plan.id}`}
                                  onOpenChange={(open) => setExpandedPlan(open ? `standalone-${plan.id}` : null)}
                                >
                                  <CollapsibleContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                                    {Object.entries(plan.features || {}).slice(4).map(([key, value]) => (
                                      <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                        <CheckCircle2 sx={{ height: 16, width: 16, flexShrink: 0, mt: 0.25, color: 'success.main' }} />
                                        <Box component="span" sx={{ fontSize: '0.875rem' }}>{getFeatureDisplay(key, value)}</Box>
                                      </Box>
                                    ))}
                                  </CollapsibleContent>
                                  <CollapsibleTrigger sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem', color: 'primary.main', width: '100%', mt: 1, '&:hover': { textDecoration: 'underline' } }}>
                                    {expandedPlan === `standalone-${plan.id}` ? (
                                      <>
                                        <ChevronDown sx={{ height: 12, width: 12, transform: 'rotate(180deg)' }} />
                                        Show less
                                      </>
                                    ) : (
                                      <>
                                        <ChevronDown sx={{ height: 12, width: 12 }} />
                                        +{Object.keys(plan.features || {}).length - 4} more
                                      </>
                                    )}
                                  </CollapsibleTrigger>
                                </Collapsible>
                              )}
                            </Box>
                            <Button
                              sx={{ width: '100%', mt: 1.5, flexShrink: 0 }}
                              onClick={() => navigate("/school-admin/signup")}
                            >
                              {standalonePrice === 0 ? "Start Free" : "Get Started"}
                            </Button>
                          </Card>
                        );
                      })}
                    </Box>
                  </AccordionContent>
                </AccordionItem>

                {/* Group/Organization Plans */}
                <AccordionItem value="group" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
                  <AccordionTrigger sx={{ px: 3 }} aria-label="Group & Network Plans - For school groups, networks, and multi-tenant organizations">
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', pr: 2 }}>
                      <Box sx={{ textAlign: 'left' }}>
                        <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>Group & Network Plans</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                          For school groups, networks, and multi-tenant organizations
                        </Box>
                      </Box>
                    </Box>
                  </AccordionTrigger>
                  <AccordionContent sx={{ px: 3, pb: 3 }}>
                    <Box sx={{ mb: 1.5, px: 1, py: 1, borderRadius: '6px', fontSize: '0.875rem', color: 'text.secondary', bgcolor: 'action.hover' }}>
                      <strong>Group pricing shown.</strong> Volume discounts available for multiple schools. Contact sales for custom quotes.
                    </Box>
                    <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
                      {groupPlans.map((plan, _idx) => {
                        const planKey = plan.name.toLowerCase();
                        const groupPrice = groupPricing[planKey] || 0;
                        return (
                          <Card key={`group-${plan.id}`} sx={{ p: 3, height: '400px', display: 'flex', flexDirection: 'column', transition: 'all 150ms', '&:hover': { boxShadow: 3 } }}>
                            <Box sx={{  flexShrink: 0 ,  mb: 1.5  }}>
                              <Box component="h4" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>{plan.name}</Box>
                              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
                                <Box component="span" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
                                  {groupPrice === 0 ? "Contact Sales" : `KES ${groupPrice.toLocaleString()}`}
                                </Box>
                                {groupPrice > 0 && (
                                  <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>/month</Box>
                                )}
                              </Box>
                            </Box>
                            <Box sx={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1, pr: 1, minHeight: 0 }}>
                              {Object.entries(plan.features || {}).slice(0, 4).map(([key, value]) => (
                                <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                  <CheckCircle2 sx={{ height: 16, width: 16, flexShrink: 0, mt: 0.25, color: 'success.main' }} />
                                  <Box component="span" sx={{ fontSize: '0.875rem' }}>{getFeatureDisplay(key, value)}</Box>
                                </Box>
                              ))}
                              {Object.keys(plan.features || {}).length > 4 && (
                                <Collapsible
                                  open={expandedPlan === `group-${plan.id}`}
                                  onOpenChange={(open) => setExpandedPlan(open ? `group-${plan.id}` : null)}
                                >
                                  <CollapsibleContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                                    {Object.entries(plan.features || {}).slice(4).map(([key, value]) => (
                                      <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                        <CheckCircle2 sx={{ height: 16, width: 16, flexShrink: 0, mt: 0.25, color: 'success.main' }} />
                                        <Box component="span" sx={{ fontSize: '0.875rem' }}>{getFeatureDisplay(key, value)}</Box>
                                      </Box>
                                    ))}
                                  </CollapsibleContent>
                                  <CollapsibleTrigger sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem', color: 'primary.main', width: '100%', mt: 1, '&:hover': { textDecoration: 'underline' } }}>
                                    {expandedPlan === `group-${plan.id}` ? (
                                      <>
                                        <ChevronDown sx={{ height: 12, width: 12, transform: 'rotate(180deg)' }} />
                                        Show less
                                      </>
                                    ) : (
                                      <>
                                        <ChevronDown sx={{ height: 12, width: 12 }} />
                                        +{Object.keys(plan.features || {}).length - 4} more
                                      </>
                                    )}
                                  </CollapsibleTrigger>
                                </Collapsible>
                              )}
                            </Box>
                            <Button
                              sx={{ width: '100%', mt: 1.5, flexShrink: 0 }}
                              onClick={() => navigate("/school-admin/signup")}
                            >
                              {groupPrice === 0 ? "Contact Sales" : "Get Started"}
                            </Button>
                          </Card>
                        );
                      })}
                    </Box>
                  </AccordionContent>
                </AccordionItem>

                {/* Custom Plans */}
                <AccordionItem value="custom" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
                  <AccordionTrigger sx={{ px: 3 }} aria-label="Enterprise & Custom Plans - Build your own plan with the features you need">
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', pr: 2 }}>
                      <Box sx={{ textAlign: 'left' }}>
                        <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>Enterprise & Custom Plans</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                          Build your own plan with the features you need
                        </Box>
                      </Box>
                    </Box>
                  </AccordionTrigger>
                  <AccordionContent sx={{ px: 3, pb: 3 }}>
                    <CustomPlanBuilder />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}
          </Box>
        </Box>
      </Box>

      {/* Social Proof Section */}
      <Box component="section" sx={{ borderBottom: 1, borderColor: 'divider', py: { md: 16 }, bgcolor: 'action.hover' }}>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2 }}>
          <Box sx={{ mb: 8, textAlign: 'center' }}>
            <Box component="h2" sx={{ mb: 2, fontSize: { md: '2.25rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
              Trusted by schools across Africa
            </Box>
            <Box component="p" sx={{ fontSize: '1.125rem', color: 'text.secondary' }}>
              See what educators are saying about SchoolHub
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gap: 4, maxWidth: '72rem', mx: 'auto', gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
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
              <Card key={index} sx={{ p: 3, transition: 'all 300ms', '&:hover': { boxShadow: 6 } }} style={{ animationDelay: `${index * 100}ms` }}>
                <Box sx={{ display: 'flex', gap: 0.5, mb: 2 }}>
                  {Array.from({ length: testimonial.rating }).map((_, i) => (
                    <Star key={i} sx={{ height: 16, width: 16, color: 'warning.main', fill: 'currentColor' }} />
                  ))}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 3, fontStyle: 'italic', lineHeight: 1.6 }}>
                  "{testimonial.content}"
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ height: '40px', width: '40px', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.50' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'primary.main' }}>
                      {testimonial.name.split(' ').map(n => n[0]).join('')}
                    </Box>
                  </Box>
                  <Box>
                    <Box sx={{ fontWeight: 600, fontSize: '0.875rem' }}>{testimonial.name}</Box>
                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{testimonial.role}</Box>
                  </Box>
                </Box>
              </Card>
            ))}
          </Box>
        </Box>
      </Box>

      {/* CTA Section */}
      <Box component="section" sx={{ borderBottom: 1, borderColor: 'divider', py: { md: 16 }, background: 'linear-gradient(to bottom right, hsl(var(--primary) / 0.05), hsl(var(--accent) / 0.05), hsl(var(--primary) / 0.05))' }}>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2 }}>
          <Box sx={{ mx: 'auto', maxWidth: '48rem', textAlign: 'center' }}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 2, py: 1, borderRadius: '9999px', color: 'primary.main', fontSize: '0.875rem', fontWeight: 500, mb: 3, bgcolor: 'primary.50' }}>
              <TrendingUp sx={{ height: 16, width: 16 }} />
              Join 500+ schools already using SchoolHub
            </Box>
            <Box component="h2" sx={{ mb: 3, fontSize: { xs: '2.25rem', md: '3rem', lg: '3.75rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
              Ready to transform your school?
            </Box>
            <Box component="p" sx={{ mb: 5, fontSize: '1.25rem', color: 'text.secondary', maxWidth: '2xl', mx: 'auto' }}>
              Start free today. No credit card required. Set up in minutes.
            </Box>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, justifyContent: 'center' }}>
              <Button
                size="lg"
                type="button"
                sx={{ height: 56, px: 5, fontSize: '1rem', fontWeight: 600, boxShadow: 2, transition: 'all 150ms', minHeight: '56px' }}
                onClick={() => navigate("/school-admin/signup")}
              >
                Start Free Trial
                <ArrowRight sx={{ ml: 1, height: 20, width: 20 }} />
              </Button>
              <Button
                size="lg"
                variant="outline"
                type="button"
                sx={{ height: 56, px: 5, fontSize: '1rem', fontWeight: 600, minHeight: '56px', border: '2px solid' }}
                onClick={() => {
                  const element = document.getElementById('pricing');
                  element?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                View Pricing
              </Button>
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Footer */}
      <Box component="footer" sx={{ py: { md: 10 } }}>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2 }}>
          <Box sx={{ display: 'grid', gap: { xs: 4, md: 6 }, maxWidth: '72rem', mx: 'auto', gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
            <Box>
              <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ display: 'flex', height: '28px', width: '28px', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', bgcolor: 'text.primary' }}>
                  <GraduationCap sx={{ height: 16, width: 16, color: 'background.default' }} />
                </Box>
                <Box component="span" sx={{ fontWeight: 600 }}>SchoolHub</Box>
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.6 }}>
                Modern school management for Africa
              </Box>
            </Box>
            <Box>
              <Box component="h4" sx={{ mb: 2, fontSize: '0.875rem', fontWeight: 600 }}>Product</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                <li><a href="#features" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Features</a></li>
                <li><a href="#pricing" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Pricing</a></li>
                <li><a href="/contact?type=demo" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Demo</a></li>
              </Box>
            </Box>
            <Box>
              <Box component="h4" sx={{ mb: 2, fontSize: '0.875rem', fontWeight: 600 }}>Company</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                <li><a href="/about" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>About</a></li>
                <li><a href="/contact" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Contact</a></li>
                <li><a href="/contact?type=careers" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Careers</a></li>
              </Box>
            </Box>
            <Box>
              <Box component="h4" sx={{ mb: 2, fontSize: '0.875rem', fontWeight: 600 }}>Legal</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                <li><a href="/privacy" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Privacy</a></li>
                <li><a href="/terms" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Terms</a></li>
                <li><a href="/security-info" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Security</a></li>
              </Box>
            </Box>
          </Box>
          <Box sx={{ mt: 8, borderTop: 1, borderColor: 'divider', pt: 4, fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', maxWidth: '72rem', mx: 'auto' }}>
            © 2025 SchoolHub. All rights reserved.
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default Index;
