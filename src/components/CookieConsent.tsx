import { useState, useEffect } from 'react';
import CloseIcon from "@mui/icons-material/Close";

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
            <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t-2 border-gray-200 shadow-lg p-4 md:p-6">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div className="flex-1">
                            <h3 className="text-lg font-semibold text-gray-900 mb-2">
                                We value your privacy
                            </h3>
                            <p className="text-sm text-gray-600">
                                We use cookies to enhance your experience, analyze site traffic, and personalize content.
                                You can customize your preferences or accept all cookies.{' '}
                                <a
                                    href="/legal/privacy-policy"
                                    className="text-blue-600 hover:underline"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Learn more
                                </a>
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={handleRejectOptional}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                            >
                                Reject Optional
                            </button>
                            <button
                                onClick={() => setShowPreferences(true)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                            >
                                Customize
                            </button>
                            <button
                                onClick={handleAcceptAll}
                                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                            >
                                Accept All
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Preferences Modal */}
            {showPreferences && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-2xl font-bold text-gray-900">
                                    Cookie Preferences
                                </h2>
                                <button
                                    onClick={() => setShowPreferences(false)}
                                    className="text-gray-400 hover:text-gray-600"
                                >
                                    <CloseIcon className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                {/* Essential Cookies */}
                                <div className="border-b pb-4">
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="text-lg font-semibold text-gray-900">
                                            Essential Cookies
                                        </h3>
                                        <span className="px-3 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded-full">
                                            Always Active
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-600">
                                        These cookies are necessary for the website to function and cannot be switched off.
                                        They are usually only set in response to actions made by you, such as setting your
                                        privacy preferences, logging in, or filling in forms.
                                    </p>
                                </div>

                                {/* Analytics Cookies */}
                                <div className="border-b pb-4">
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="text-lg font-semibold text-gray-900">
                                            Analytics Cookies
                                        </h3>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <span className="sr-only">Toggle analytics cookies</span>
                                            <input
                                                type="checkbox"
                                                checked={preferences.analytics}
                                                onChange={(e) => setPreferences({ ...preferences, analytics: e.target.checked })}
                                                className="sr-only peer"
                                                aria-label="Toggle analytics cookies"
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                                        </label>
                                    </div>
                                    <p className="text-sm text-gray-600">
                                        These cookies allow us to count visits and traffic sources so we can measure and
                                        improve the performance of our site. They help us know which pages are the most and
                                        least popular and see how visitors move around the site.
                                    </p>
                                </div>

                                {/* Performance Cookies */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="text-lg font-semibold text-gray-900">
                                            Performance Cookies
                                        </h3>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <span className="sr-only">Toggle performance cookies</span>
                                            <input
                                                type="checkbox"
                                                checked={preferences.performance}
                                                onChange={(e) => setPreferences({ ...preferences, performance: e.target.checked })}
                                                className="sr-only peer"
                                                aria-label="Toggle performance cookies"
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                                        </label>
                                    </div>
                                    <p className="text-sm text-gray-600">
                                        These cookies help us identify and fix errors, understand how you interact with the
                                        website, and improve overall performance. This includes error tracking and monitoring services.
                                    </p>
                                </div>
                            </div>

                            <div className="flex gap-3 mt-6 pt-6 border-t">
                                <button
                                    onClick={() => setShowPreferences(false)}
                                    className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleCustomSave}
                                    className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                                >
                                    Save Preferences
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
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
