/** FR-011 / INV-TRUTH-028: verifier probes and deterministic split-position seeds. */
export const verifierProbes = [
  ['semicolonless numeric entity', 'copy.html', 'BrightPath &#114aises academic attainment.'],
  [
    'named zero-width entity',
    'copy.html',
    'BrightPath ra&ZeroWidthSpace;ises academic attainment.',
  ],
  ['HTML comment', 'copy.html', 'BrightPath ra<!-- > -->ises academic attainment.'],
  ['Markdown HTML comment', 'copy.md', 'BrightPath ra<!-- > -->ises academic attainment.'],
  [
    'foreign CDATA',
    'copy.html',
    '<svg><text>BrightPath ra<![CDATA[ises]]> academic attainment.</text></svg>',
  ],
  [
    'MDX static expressions',
    'copy.mdx',
    "BrightPath {'rai' /* gap */}{'ses'} academic attainment.",
  ],
  [
    'MDX attribute expression',
    'copy.mdx',
    'BrightPath ra<span title={1 < 2 ? ">" : "<"}>ises</span> academic attainment.',
  ],
  ['invisible separator', 'copy.md', 'BrightPath ra\u2063ises academic attainment.'],
];

export const splitClaims = [
  'BrightPath raises academic attainment.',
  'BrightPath improves outcomes.',
  'Save five hours weekly.',
  'Trusted by hundreds of schools.',
];

// Each family preserves the seeded visible text at EVERY position (including
// whitespace and both endpoints). No random samples or word-only split checks.
export const splitWrappers = [
  ...['span', 'b', 'strong', 'em', 'i', 'a', 'small', 'mark'].map((tag) => ({
    name: `HTML ${tag}`,
    path: 'copy.html',
    wrap: (a, b) => `${a}<${tag}>${b}</${tag}>`,
  })),
  {
    name: 'HTML quoted attribute',
    path: 'copy.html',
    wrap: (a, b) => `${a}<span title="1 > 0">${b}</span>`,
  },
  { name: 'HTML comment', path: 'copy.html', wrap: (a, b) => `${a}<!-- > -->${b}` },
  {
    name: 'SVG CDATA',
    path: 'copy.html',
    wrap: (a, b) => `<svg><text>${a}<![CDATA[${b}]]></text></svg>`,
  },
  ...['span', 'b', 'em', 'strong', 'i', 'mark'].map((tag) => ({
    name: `Markdown HTML ${tag}`,
    path: 'copy.md',
    wrap: (a, b) => `${a}<${tag}>${b}</${tag}>`,
  })),
  { name: 'Markdown comment', path: 'copy.md', wrap: (a, b) => `${a}<!-- > -->${b}` },
  { name: 'Markdown link', path: 'copy.md', wrap: (a, b) => `${a}[${b}](https://example.invalid)` },
  {
    name: 'Markdown reference',
    path: 'copy.md',
    wrap: (a, b) => `${a}[${b}][claim]\n\n[claim]: https://example.invalid`,
  },
  { name: 'MDX span', path: 'copy.mdx', wrap: (a, b) => `${a}<span>${b}</span>` },
  { name: 'MDX nested', path: 'copy.mdx', wrap: (a, b) => `${a}<span><b>${b}</b></span>` },
  {
    name: 'MDX quoted attribute',
    path: 'copy.mdx',
    wrap: (a, b) => `${a}<span title="1 > 0">${b}</span>`,
  },
  {
    name: 'MDX attribute expression',
    path: 'copy.mdx',
    wrap: (a, b) => `${a}<span title={1 < 2 ? ">" : "<"}>${b}</span>`,
  },
  {
    name: 'MDX strings',
    path: 'copy.mdx',
    wrap: (a, b) => `{${JSON.stringify(a)}}{${JSON.stringify(b)}}`,
  },
  {
    name: 'MDX string comment',
    path: 'copy.mdx',
    wrap: (a, b) => `{${JSON.stringify(a)} /* gap */}{${JSON.stringify(b)}}`,
  },
  {
    name: 'MDX concatenation',
    path: 'copy.mdx',
    wrap: (a, b) => `{${JSON.stringify(a)} + ${JSON.stringify(b)}}`,
  },
  { name: 'MDX fragment', path: 'copy.mdx', wrap: (a, b) => `${a}<>${b}</>` },
  {
    name: 'MDX expression child',
    path: 'copy.mdx',
    wrap: (a, b) => `${a}<span>{${JSON.stringify(b)}}</span>`,
  },
  { name: 'MDX empty comment', path: 'copy.mdx', wrap: (a, b) => `${a}{/* > */}${b}` },
];
