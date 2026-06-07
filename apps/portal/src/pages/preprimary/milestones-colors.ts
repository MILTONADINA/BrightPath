// MUI palette mappings for the milestones page. Extracted from
// DevelopmentMilestones.tsx to keep it under the portal 300-line gate.
// Stored Tailwind tokens are mapped to MUI palette values (Tailwind not in this build).

export const domainTextColor: Record<string, string> = {
  'text-blue-500': 'info.main',
  'text-green-500': 'success.main',
  'text-orange-500': 'warning.main',
  'text-pink-500': 'secondary.main',
  'text-purple-500': 'secondary.dark',
  'text-yellow-500': 'warning.light',
};

export const domainBgColor: Record<string, string> = {
  'bg-blue-50': 'info.light',
  'bg-green-50': 'success.light',
  'bg-orange-50': 'warning.light',
  'bg-pink-50': 'secondary.light',
  'bg-purple-50': 'secondary.light',
  'bg-yellow-50': 'warning.light',
};

export const statusBgColor: Record<string, string> = {
  'bg-gray-200': 'grey.300',
  'bg-yellow-300': 'warning.light',
  'bg-blue-300': 'info.light',
  'bg-green-400': 'success.main',
  'bg-purple-400': 'secondary.main',
};

// Map milestone status keys to a Badge variant.
export const statusBadgeVariant: Record<string, 'secondary' | 'warning' | 'default' | 'success'> = {
  not_started: 'secondary',
  emerging: 'warning',
  developing: 'default',
  achieved: 'success',
  exceeded: 'default',
};
