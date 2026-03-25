#!/usr/bin/env node
/**
 * Tailwind → MUI codemod script
 *
 * Converts common Tailwind className patterns to MUI sx props.
 * Handles: spacing, flex, grid, display, sizing, borders, text alignment.
 * Skips: cn() calls, dynamic classNames, shadcn components.
 */

import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

// Tailwind spacing → MUI theme spacing (1 unit = 8px)
const SPACING_MAP = {
  '0': 0, '0.5': 0.25, '1': 0.5, '1.5': 0.75, '2': 1, '2.5': 1.25,
  '3': 1.5, '4': 2, '5': 2.5, '6': 3, '8': 4, '10': 5, '12': 6,
  '16': 8, '20': 10, '24': 12, '32': 16, '40': 20, '48': 24,
  '56': 28, '64': 32, 'px': '1px', 'auto': "'auto'"
};

// Static className → sx prop mappings
const CLASS_TO_SX = {
  // Display
  'flex': "display: 'flex'",
  'inline-flex': "display: 'inline-flex'",
  'grid': "display: 'grid'",
  'inline-grid': "display: 'inline-grid'",
  'block': "display: 'block'",
  'inline-block': "display: 'inline-block'",
  'inline': "display: 'inline'",
  'hidden': "display: 'none'",

  // Flex direction
  'flex-row': "flexDirection: 'row'",
  'flex-col': "flexDirection: 'column'",
  'flex-row-reverse': "flexDirection: 'row-reverse'",
  'flex-col-reverse': "flexDirection: 'column-reverse'",

  // Flex wrap
  'flex-wrap': "flexWrap: 'wrap'",
  'flex-nowrap': "flexWrap: 'nowrap'",

  // Flex grow/shrink
  'flex-1': "flex: 1",
  'flex-auto': "flex: '1 1 auto'",
  'flex-none': "flex: 'none'",
  'grow': "flexGrow: 1",
  'grow-0': "flexGrow: 0",
  'shrink': "flexShrink: 1",
  'shrink-0': "flexShrink: 0",

  // Justify
  'justify-start': "justifyContent: 'flex-start'",
  'justify-end': "justifyContent: 'flex-end'",
  'justify-center': "justifyContent: 'center'",
  'justify-between': "justifyContent: 'space-between'",
  'justify-around': "justifyContent: 'space-around'",
  'justify-evenly': "justifyContent: 'space-evenly'",

  // Align items
  'items-start': "alignItems: 'flex-start'",
  'items-end': "alignItems: 'flex-end'",
  'items-center': "alignItems: 'center'",
  'items-baseline': "alignItems: 'baseline'",
  'items-stretch': "alignItems: 'stretch'",

  // Align self
  'self-start': "alignSelf: 'flex-start'",
  'self-end': "alignSelf: 'flex-end'",
  'self-center': "alignSelf: 'center'",
  'self-stretch': "alignSelf: 'stretch'",

  // Text align
  'text-left': "textAlign: 'left'",
  'text-center': "textAlign: 'center'",
  'text-right': "textAlign: 'right'",

  // Position
  'relative': "position: 'relative'",
  'absolute': "position: 'absolute'",
  'fixed': "position: 'fixed'",
  'sticky': "position: 'sticky'",

  // Overflow
  'overflow-hidden': "overflow: 'hidden'",
  'overflow-auto': "overflow: 'auto'",
  'overflow-scroll': "overflow: 'scroll'",
  'overflow-x-auto': "overflowX: 'auto'",
  'overflow-y-auto': "overflowY: 'auto'",

  // Sizing
  'w-full': "width: '100%'",
  'h-full': "height: '100%'",
  'w-auto': "width: 'auto'",
  'h-auto': "height: 'auto'",
  'min-w-0': "minWidth: 0",
  'min-h-0': "minHeight: 0",
  'max-w-full': "maxWidth: '100%'",

  // Cursor
  'cursor-pointer': "cursor: 'pointer'",
  'cursor-default': "cursor: 'default'",
  'cursor-not-allowed': "cursor: 'not-allowed'",

  // Misc
  'truncate': "overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'",
  'whitespace-nowrap': "whiteSpace: 'nowrap'",
  'whitespace-pre-wrap': "whiteSpace: 'pre-wrap'",
  'break-words': "wordBreak: 'break-word'",
  'touch-manipulation': null, // Remove entirely
  'touch-target-sm': null,    // Remove entirely
};

function convertSpacing(prefix, value) {
  const muiVal = SPACING_MAP[value];
  if (muiVal === undefined) return null;

  const propMap = {
    'p': 'p', 'px': 'px', 'py': 'py', 'pt': 'pt', 'pb': 'pb', 'pl': 'pl', 'pr': 'pr',
    'm': 'm', 'mx': 'mx', 'my': 'my', 'mt': 'mt', 'mb': 'mb', 'ml': 'ml', 'mr': 'mr',
    'gap': 'gap', 'gap-x': 'columnGap', 'gap-y': 'rowGap',
  };

  const prop = propMap[prefix];
  if (!prop) return null;
  return `${prop}: ${muiVal}`;
}

function convertClass(cls) {
  // Direct mappings
  if (cls in CLASS_TO_SX) return CLASS_TO_SX[cls];

  // Spacing: p-4, px-2, mt-8, gap-3, etc.
  const spacingMatch = cls.match(/^(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y)-(\d+\.?\d*|px|auto)$/);
  if (spacingMatch) return convertSpacing(spacingMatch[1], spacingMatch[2]);

  // Negative spacing: -mt-4
  const negSpacingMatch = cls.match(/^-(m|mt|mb|ml|mr|mx|my)-(\d+\.?\d*)$/);
  if (negSpacingMatch) {
    const val = SPACING_MAP[negSpacingMatch[2]];
    if (val !== undefined) {
      const prop = negSpacingMatch[1];
      return `${prop}: -${val}`;
    }
  }

  // Width/height with spacing: w-64, h-12
  const sizeMatch = cls.match(/^(w|h)-(\d+\.?\d*)$/);
  if (sizeMatch) {
    const prop = sizeMatch[1] === 'w' ? 'width' : 'height';
    const val = SPACING_MAP[sizeMatch[2]];
    if (val !== undefined) return `${prop}: ${typeof val === 'number' ? val * 8 : val}`;
  }

  // min-w, max-w, min-h, max-h
  const minMaxMatch = cls.match(/^(min|max)-(w|h)-(\d+)$/);
  if (minMaxMatch) {
    const prop = `${minMaxMatch[1]}${minMaxMatch[2] === 'w' ? 'Width' : 'Height'}`;
    const val = SPACING_MAP[minMaxMatch[3]];
    if (val !== undefined) return `${prop}: ${typeof val === 'number' ? val * 8 : val}`;
  }

  // Grid columns: grid-cols-2, grid-cols-3
  const gridColMatch = cls.match(/^grid-cols-(\d+)$/);
  if (gridColMatch) return `gridTemplateColumns: 'repeat(${gridColMatch[1]}, 1fr)'`;

  // Border radius: rounded, rounded-md, rounded-lg, rounded-full
  const roundedMap = {
    'rounded': "borderRadius: 1",
    'rounded-sm': "borderRadius: 0.5",
    'rounded-md': "borderRadius: 1.5",
    'rounded-lg': "borderRadius: 2",
    'rounded-xl': "borderRadius: 3",
    'rounded-2xl': "borderRadius: 4",
    'rounded-full': "borderRadius: '50%'",
    'rounded-none': "borderRadius: 0",
  };
  if (cls in roundedMap) return roundedMap[cls];

  // Font weight
  const fontWeightMap = {
    'font-thin': "fontWeight: 100",
    'font-light': "fontWeight: 300",
    'font-normal': "fontWeight: 400",
    'font-medium': "fontWeight: 500",
    'font-semibold': "fontWeight: 600",
    'font-bold': "fontWeight: 700",
    'font-extrabold': "fontWeight: 800",
  };
  if (cls in fontWeightMap) return fontWeightMap[cls];

  // Opacity
  const opacityMatch = cls.match(/^opacity-(\d+)$/);
  if (opacityMatch) return `opacity: ${parseInt(opacityMatch[1]) / 100}`;

  // z-index
  const zMatch = cls.match(/^z-(\d+)$/);
  if (zMatch) return `zIndex: ${zMatch[1]}`;

  // Inset: top-0, right-0, bottom-0, left-0, inset-0
  const insetMap = { 'top': 'top', 'right': 'right', 'bottom': 'bottom', 'left': 'left', 'inset': 'inset' };
  const insetMatch = cls.match(/^(top|right|bottom|left|inset)-(\d+)$/);
  if (insetMatch) {
    const val = SPACING_MAP[insetMatch[2]];
    if (val !== undefined) return `${insetMap[insetMatch[1]]}: ${typeof val === 'number' ? val * 8 : val}`;
  }

  return undefined; // Cannot convert
}

function processClassName(classString) {
  const classes = classString.trim().split(/\s+/);
  const sxProps = [];
  const remaining = [];

  for (const cls of classes) {
    // Skip responsive prefixes (sm:, md:, lg:), hover:, focus:, dark:
    if (cls.includes(':')) {
      remaining.push(cls);
      continue;
    }

    const converted = convertClass(cls);
    if (converted === null) continue; // Explicitly remove (touch-manipulation etc.)
    if (converted === undefined) {
      remaining.push(cls);
      continue;
    }
    sxProps.push(converted);
  }

  return { sxProps, remaining };
}

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');
  let modified = false;

  // Skip files that use cn() heavily (shadcn pattern)
  const cnCount = (content.match(/\bcn\(/g) || []).length;
  const classNameCount = (content.match(/className=/g) || []).length;
  if (cnCount > 0 && cnCount >= classNameCount * 0.5) {
    return { modified: false, reason: 'cn()-heavy file' };
  }

  // Pattern: className="static tailwind classes"
  const staticPattern = /className="([^"{}]+)"/g;
  let match;
  const replacements = [];

  while ((match = staticPattern.exec(content)) !== null) {
    const fullMatch = match[0];
    const classStr = match[1];

    // Skip if it contains template literals or JS expressions
    if (classStr.includes('${') || classStr.includes('{')) continue;

    const { sxProps, remaining } = processClassName(classStr);

    if (sxProps.length === 0) continue; // Nothing to convert

    const sxString = `sx={{ ${sxProps.join(', ')} }}`;

    if (remaining.length === 0) {
      // All classes converted
      replacements.push({ from: fullMatch, to: sxString });
    } else {
      // Partial: keep className for remaining, add sx for converted
      replacements.push({
        from: fullMatch,
        to: `className="${remaining.join(' ')}" ${sxString}`
      });
    }
  }

  // Apply replacements (in reverse order to preserve positions)
  for (const { from, to } of replacements.reverse()) {
    content = content.replace(from, to);
    modified = true;
  }

  // Also handle: className={'static classes'}
  const singleQuotePattern = /className=\{'([^'{}]+)'\}/g;
  while ((match = singleQuotePattern.exec(content)) !== null) {
    const fullMatch = match[0];
    const classStr = match[1];

    const { sxProps, remaining } = processClassName(classStr);
    if (sxProps.length === 0) continue;

    const sxString = `sx={{ ${sxProps.join(', ')} }}`;
    if (remaining.length === 0) {
      content = content.replace(fullMatch, sxString);
    } else {
      content = content.replace(fullMatch, `className="${remaining.join(' ')}" ${sxString}`);
    }
    modified = true;
  }

  // Remove empty className=""
  if (content.includes('className=""')) {
    content = content.replace(/ ?className=""/g, '');
    modified = true;
  }

  // Add Box import if we added sx to <div> elements
  if (modified && content.includes('<div') && content.includes('sx={{')) {
    // Check if Box is already imported
    if (!content.includes("import Box") && !content.includes("import { Box") && !content.includes("Box,")) {
      // Add Box import from @mui/material
      const muiImportMatch = content.match(/import \{([^}]+)\} from ['"]@mui\/material['"]/);
      if (muiImportMatch) {
        if (!muiImportMatch[1].includes('Box')) {
          content = content.replace(
            muiImportMatch[0],
            muiImportMatch[0].replace('{', '{ Box,')
          );
        }
      }
    }
  }

  if (modified) {
    fs.writeFileSync(filePath, content, 'utf-8');
  }

  return { modified, replacementsCount: replacements.length };
}

// Main
async function main() {
  const targetDirs = [
    'src/pages/**/*.tsx',
    'src/components/**/*.tsx',
  ];

  // Exclude ui/ directory
  const excludePatterns = ['**/node_modules/**', '**/ui/**'];

  let totalModified = 0;
  let totalReplacements = 0;
  let totalFiles = 0;

  for (const pattern of targetDirs) {
    const files = await glob(pattern, {
      cwd: '/Users/milto/Projects/BrightPath',
      absolute: true,
      ignore: excludePatterns
    });

    for (const file of files) {
      totalFiles++;
      const result = processFile(file);
      if (result.modified) {
        totalModified++;
        totalReplacements += result.replacementsCount || 0;
        console.log(`  ✓ ${path.relative('/Users/milto/Projects/BrightPath', file)} (${result.replacementsCount} replacements)`);
      }
    }
  }

  console.log(`\nDone: ${totalModified}/${totalFiles} files modified, ${totalReplacements} className→sx conversions`);
}

main().catch(console.error);
