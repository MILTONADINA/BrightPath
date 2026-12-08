/** Accessibility Settings Page — comprehensive accessibility configuration. */

import { useState } from 'react';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import BoltIcon from '@mui/icons-material/Bolt';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import TextFieldsIcon from '@mui/icons-material/TextFields';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import { useAccessibility } from '@/hooks/useAccessibility';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Box } from '@mui/material';

export default function AccessibilitySettings() {
  const { preferences, updatePreference, isUpdating } = useAccessibility();
  const [darkModeStyle, setDarkModeStyle] = useState<'system' | 'gray' | 'amoled'>(() => {
    if (typeof window !== 'undefined') {
      const stored = browserStore.getItem('darkModeStyle');
      return (stored as 'system' | 'gray' | 'amoled') || 'system';
    }
    return 'system';
  });

  const toggleSetting = (key: keyof typeof preferences) => {
    if (!preferences) return;
    const currentValue = preferences[key];
    if (typeof currentValue === 'boolean') {
      updatePreference({ [key]: !currentValue });
    }
  };

  const handleDarkModeStyleChange = (value: string) => {
    // Note: dark_mode_style is not in user_accessibility_preferences table
    // This feature is available in accessibility_preferences table only
    // For now, we'll store it in localStorage as a workaround
    const validValue = value as 'system' | 'gray' | 'amoled';
    setDarkModeStyle(validValue);
    if (typeof window !== 'undefined') {
      browserStore.setItem('darkModeStyle', validValue);
      // Apply the style immediately
      document.documentElement.setAttribute('data-theme-style', validValue);
    }
  };

  return (
    <Box sx={{ maxWidth: '56rem', mx: 'auto', px: 4, py: 6 }}>
      <Box sx={{ mb: 5 }}>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
          Accessibility Settings
        </Box>
        <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary', mt: 1 }}>
          Configure the interface to meet your accessibility needs
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <Card>
          <CardHeader>
            <CardTitle>Theme Preferences</CardTitle>
            <CardDescription>Customize dark mode appearance to your preference</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 3 }}>
                <DarkModeIcon
                  sx={{ height: 20, width: 20, color: 'text.secondary', flexShrink: 0, mt: 0.5 }}
                />
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div>
                    <Label sx={{ fontSize: '0.875rem' }}>Dark Mode Style</Label>
                    <Box
                      component="p"
                      sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}
                    >
                      Choose your preferred dark mode appearance
                    </Box>
                  </div>
                  <RadioGroup
                    value={darkModeStyle}
                    onValueChange={handleDarkModeStyleChange}
                    sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        p: 2,
                        borderRadius: '8px',
                        border: 1,
                        borderColor: 'divider',
                      }}
                    >
                      <RadioGroupItem value="system" id="system" disabled={isUpdating} />
                      <Label
                        htmlFor="system"
                        sx={{ flex: 1, cursor: 'pointer', fontSize: '0.875rem' }}
                      >
                        <Box sx={{ fontWeight: 500 }}>Follow Device Theme</Box>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Automatically match your system preferences
                        </Box>
                      </Label>
                    </Box>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        p: 2,
                        borderRadius: '8px',
                        border: 1,
                        borderColor: 'divider',
                      }}
                    >
                      <RadioGroupItem value="gray" id="gray" disabled={isUpdating} />
                      <Label
                        htmlFor="gray"
                        sx={{ flex: 1, cursor: 'pointer', fontSize: '0.875rem' }}
                      >
                        <Box sx={{ fontWeight: 500 }}>Gray Dark Mode</Box>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Professional dark gray background
                        </Box>
                      </Label>
                    </Box>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        p: 2,
                        borderRadius: '8px',
                        border: 1,
                        borderColor: 'divider',
                      }}
                    >
                      <RadioGroupItem value="amoled" id="amoled" disabled={isUpdating} />
                      <Label
                        htmlFor="amoled"
                        sx={{ flex: 1, cursor: 'pointer', fontSize: '0.875rem' }}
                      >
                        <Box sx={{ fontWeight: 500 }}>AMOLED Black</Box>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Pure black for OLED screens
                        </Box>
                      </Label>
                    </Box>
                  </RadioGroup>
                </Box>
              </Box>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Visual Preferences</CardTitle>
            <CardDescription>Adjust visual elements for better readability</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 3,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flex: 1 }}>
                <VisibilityIcon
                  sx={{ height: 20, width: 20, color: 'text.secondary', flexShrink: 0 }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Label htmlFor="high-contrast" sx={{ fontSize: '0.875rem' }}>
                    High Contrast Mode
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Increase contrast between text and background
                  </Box>
                </Box>
              </Box>
              <Switch
                id="high-contrast"
                checked={preferences?.high_contrast || false}
                onCheckedChange={() => toggleSetting('high_contrast')}
                disabled={isUpdating}
              />
            </Box>

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 3,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flex: 1 }}>
                <TextFieldsIcon
                  sx={{ height: 20, width: 20, color: 'text.secondary', flexShrink: 0 }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Label htmlFor="large-text" sx={{ fontSize: '0.875rem' }}>
                    Large Text
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Increase font size throughout the interface
                  </Box>
                </Box>
              </Box>
              <Switch
                id="large-text"
                checked={preferences?.large_text || false}
                onCheckedChange={() => toggleSetting('large_text')}
                disabled={isUpdating}
              />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Motion &amp; Animation</CardTitle>
            <CardDescription>Control animations and transitions</CardDescription>
          </CardHeader>
          <CardContent>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 3,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flex: 1 }}>
                <BoltIcon sx={{ height: 20, width: 20, color: 'text.secondary', flexShrink: 0 }} />
                <Box sx={{ minWidth: 0 }}>
                  <Label htmlFor="reduced-motion" sx={{ fontSize: '0.875rem' }}>
                    Reduced Motion
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Minimize animations and transitions
                  </Box>
                </Box>
              </Box>
              <Switch
                id="reduced-motion"
                checked={preferences?.reduce_motion || false}
                onCheckedChange={() => toggleSetting('reduce_motion')}
                disabled={isUpdating}
              />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Navigation &amp; Interaction</CardTitle>
            <CardDescription>Customize how you interact with the interface</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 3,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flex: 1 }}>
                <VolumeUpIcon
                  sx={{ height: 20, width: 20, color: 'text.secondary', flexShrink: 0 }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Label htmlFor="screen-reader" sx={{ fontSize: '0.875rem' }}>
                    Screen Reader Optimizations
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Optimize interface for screen reader users
                  </Box>
                </Box>
              </Box>
              <Switch
                id="screen-reader"
                checked={preferences?.screen_reader_optimized || false}
                onCheckedChange={() => toggleSetting('screen_reader_optimized')}
                disabled={isUpdating}
              />
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
