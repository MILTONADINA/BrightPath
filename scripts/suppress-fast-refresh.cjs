const fs = require('fs');
const path = require('path');

const filesToSuppress = [
  'src/components/gdpr/CookieConsent.tsx',
  'src/components/onboarding/FeatureTour.tsx',
  'src/components/theme-provider.tsx',
  'src/components/ui/form.tsx',
  'src/components/ui/navigation-menu.tsx',
  'src/components/ui/sidebar.tsx',
  'src/components/ui/sonner.tsx',
  'src/components/ui/toggle.tsx',
  'src/contexts/AuthContext.tsx',
  'src/hooks/useValidatedForm.tsx',
  'src/lib/tenancy/TenantContext.tsx',
  'src/routes/admin.routes.tsx',
];

const projectRoot = path.resolve(__dirname, '..');
const eslintComment = '/* eslint-disable react-refresh/only-export-components */\n';

filesToSuppress.forEach(file => {
  const filePath = path.join(projectRoot, file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Only add if not already present
    if (!content.includes('eslint-disable react-refresh/only-export-components')) {
      content = eslintComment + content;
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Added eslint-disable to: ${file}`);
    } else {
      console.log(`Already has eslint-disable: ${file}`);
    }
  } else {
    console.log(`File not found: ${file}`);
  }
});

console.log('\nDone!');

