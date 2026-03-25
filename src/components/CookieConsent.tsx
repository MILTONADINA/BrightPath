import { useState, useEffect } from 'react';
import CloseIcon from "@mui/icons-material/Close";
import Box from "@mui/material/Box";
import Switch from "@mui/material/Switch";

interface CookiePreferences {
    essential: boolean;
    analytics: boolean;
    performance: boolean;
}

export function CookieConsent() {
    const [showBanner, setShowBanner] = useState(false);
    const [showPreferences, setShowPreferences] = useState(false);
    const [preferences, setPreferences] = useState<CookiePreferences>({
        essential: true, // Always true, cannot be disabled
        analytics: false,
        performance: false,
    });

    useEffect(() => {
        const consent = localStorage.getItem('cookie-consent');
        if (!consent) {
            setShowBanner(true);
        } else {
            const saved = JSON.parse(consent);
            setPreferences(saved);
            applyCookiePreferences(saved);
        }
    }, []);

    const applyCookiePreferences = (prefs: CookiePreferences) => {
        // Apply analytics cookies
        if (prefs.analytics && window.gtag) {
            window.gtag('consent', 'update', {
                analytics_storage: 'granted',
            });
        } else if (window.gtag) {
            window.gtag('consent', 'update', {
                analytics_storage: 'denied',
            });
        }

        // Apply performance cookies (Sentry, monitoring)
        if (!prefs.performance && window.Sentry) {
            window.Sentry.close();
        }
    };

    const savePreferences = (prefs: CookiePreferences) => {
        localStorage.setItem('cookie-consent', JSON.stringify(prefs));
        setPreferences(prefs);
        applyCookiePreferences(prefs);
        setShowBanner(false);
        setShowPreferences(false);
    };

    const handleAcceptAll = () => {
        const allAccepted = {
            essential: true,
            analytics: true,
            performance: true,
        };
        savePreferences(allAccepted);
    };

    const handleRejectOptional = () => {
        const essentialOnly = {
            essential: true,
            analytics: false,
            performance: false,
        };
        savePreferences(essentialOnly);
    };

    const handleCustomSave = () => {
        savePreferences(preferences);
    };

    if (!showBanner) return null;

    return (
        <>
            {/* Cookie Banner */}
            <Box sx={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50, bgcolor: 'white', borderTop: 2, borderColor: 'grey.200', boxShadow: 3, p: { xs: 2, md: 3 } }}>
                <Box sx={{ maxWidth: '80rem', mx: 'auto' }}>
                    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { xs: 'flex-start', md: 'center' }, justifyContent: 'space-between', gap: 2 }}>
                        <Box sx={{ flex: 1 }}>
                            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, color: 'grey.900', mb: 1 }}>
                                We value your privacy
                            </Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'grey.600' }}>
                                We use cookies to enhance your experience, analyze site traffic, and personalize content.
                                You can customize your preferences or accept all cookies.{' '}
                                <Box
                                    component="a"
                                    href="/legal/privacy-policy"
                                    sx={{ '&:hover': { textDecoration: 'underline' } }}
                                    sx={{ color: 'blue.600' }}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Learn more
                                </Box>
                            </Box>
                        </Box>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                            <Box
                                component="button"
                                onClick={handleRejectOptional}
                                sx={{ '&:hover': { bgcolor: 'grey.200' } }}
                                sx={{ px: 2, py: 1, fontSize: '0.875rem', fontWeight: 500, color: 'grey.700', bgcolor: 'grey.100', borderRadius: '8px', transition: 'color 150ms, background-color 150ms' }}
                            >
                                Reject Optional
                            </Box>
                            <Box
                                component="button"
                                onClick={() => setShowPreferences(true)}
                                sx={{ '&:hover': { bgcolor: 'grey.200' } }}
                                sx={{ px: 2, py: 1, fontSize: '0.875rem', fontWeight: 500, color: 'grey.700', bgcolor: 'grey.100', borderRadius: '8px', transition: 'color 150ms, background-color 150ms' }}
                            >
                                Customize
                            </Box>
                            <Box
                                component="button"
                                onClick={handleAcceptAll}
                                sx={{ '&:hover': { bgcolor: 'primary.dark' } }}
                                sx={{ px: 2, py: 1, fontSize: '0.875rem', fontWeight: 500, color: 'white', bgcolor: 'blue.600', borderRadius: '8px', transition: 'color 150ms, background-color 150ms' }}
                            >
                                Accept All
                            </Box>
                        </Box>
                    </Box>
                </Box>
            </Box>

            {/* Preferences Modal */}
            {showPreferences && (
                <Box sx={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(0,0,0,0.5)', p: 2 }}>
                    <Box sx={{ bgcolor: 'white', borderRadius: '8px', boxShadow: 4, maxWidth: '42rem', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
                        <Box sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
                                <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'grey.900' }}>
                                    Cookie Preferences
                                </Box>
                                <Box
                                    component="button"
                                    onClick={() => setShowPreferences(false)}
                                    sx={{ '&:hover': { color: 'grey.600' } }}
                                    sx={{ color: 'grey.400' }}
                                >
                                    <CloseIcon sx={{ width: '24px', height: '24px' }} />
                                </Box>
                            </Box>

                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                {/* Essential Cookies */}
                                <Box sx={{ borderBottom: 1, borderColor: 'divider', pb: 2 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                                        <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, color: 'grey.900' }}>
                                            Essential Cookies
                                        </Box>
                                        <Box component="span" sx={{ px: 1.5, py: 0.5, fontSize: '0.75rem', fontWeight: 500, color: 'grey.600', bgcolor: 'grey.100', borderRadius: '9999px' }}>
                                            Always Active
                                        </Box>
                                    </Box>
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'grey.600' }}>
                                        These cookies are necessary for the website to function and cannot be switched off.
                                        They are usually only set in response to actions made by you, such as setting your
                                        privacy preferences, logging in, or filling in forms.
                                    </Box>
                                </Box>

                                {/* Analytics Cookies */}
                                <Box sx={{ borderBottom: 1, borderColor: 'divider', pb: 2 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                                        <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, color: 'grey.900' }}>
                                            Analytics Cookies
                                        </Box>
                                        <Switch
                                            checked={preferences.analytics}
                                            onChange={(e) => setPreferences({ ...preferences, analytics: e.target.checked })}
                                            inputProps={{ 'aria-label': 'Toggle analytics cookies' }}
                                            size="small"
                                        />
                                    </Box>
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'grey.600' }}>
                                        These cookies allow us to count visits and traffic sources so we can measure and
                                        improve the performance of our site. They help us know which pages are the most and
                                        least popular and see how visitors move around the site.
                                    </Box>
                                </Box>

                                {/* Performance Cookies */}
                                <Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                                        <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, color: 'grey.900' }}>
                                            Performance Cookies
                                        </Box>
                                        <Switch
                                            checked={preferences.performance}
                                            onChange={(e) => setPreferences({ ...preferences, performance: e.target.checked })}
                                            inputProps={{ 'aria-label': 'Toggle performance cookies' }}
                                            size="small"
                                        />
                                    </Box>
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'grey.600' }}>
                                        These cookies help us identify and fix errors, understand how you interact with the
                                        website, and improve overall performance. This includes error tracking and monitoring services.
                                    </Box>
                                </Box>
                            </Box>

                            <Box sx={{ display: 'flex', gap: 1.5, mt: 3, pt: 3, borderTop: 1, borderColor: 'divider' }}>
                                <Box
                                    component="button"
                                    onClick={() => setShowPreferences(false)}
                                    sx={{ '&:hover': { bgcolor: 'grey.200' } }}
                                    sx={{ flex: 1, px: 2, py: 1, fontSize: '0.875rem', fontWeight: 500, color: 'grey.700', bgcolor: 'grey.100', borderRadius: '8px', transition: 'color 150ms, background-color 150ms' }}
                                >
                                    Cancel
                                </Box>
                                <Box
                                    component="button"
                                    onClick={handleCustomSave}
                                    sx={{ '&:hover': { bgcolor: 'primary.dark' } }}
                                    sx={{ flex: 1, px: 2, py: 1, fontSize: '0.875rem', fontWeight: 500, color: 'white', bgcolor: 'blue.600', borderRadius: '8px', transition: 'color 150ms, background-color 150ms' }}
                                >
                                    Save Preferences
                                </Box>
                            </Box>
                        </Box>
                    </Box>
                </Box>
            )}
        </>
    );
}

// Type augmentation for window object
declare global {
    interface Window {
        gtag?: (...args: unknown[]) => void;
        Sentry?: {
            close: () => Promise<boolean>;
        };
    }
}
