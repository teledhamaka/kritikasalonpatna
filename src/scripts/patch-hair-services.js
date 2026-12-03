// scripts/patch-hair-services.js
//
// One-off enrichment of hair_services.json.
// Adds colour / outfit / vibe keywords to idealFor[] so the AI-driven
// scoring engine can match every config value against real services.

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', '..', 'public', 'hair_services.json');

const ADDITIONS = {
  // ── Colours ──────────────────────────────────────────────────────────
  'global-hair-color-patna':        ['Jet black', 'Chocolate brown', 'Auburn', 'Mahogany'],
  'balayage-patna':                 ['Chocolate brown', 'Caramel', 'Honey blonde'],
  'ombre-patna':                    ['Caramel', 'Copper'],
  'hair-highlights-patna':          ['Caramel', 'Honey blonde', 'Platinum blonde', 'Rose gold'],
  'ash-grey-hair-color-patna':      ['Platinum blonde', 'Lilac'],
  'burgundy-hair-color-patna':      ['Copper', 'Auburn', 'Mahogany'],
  'fashion-hair-color-patna':       ['Copper', 'Rose gold', 'Lilac'],
  'hair-gloss-patna':               ['Jet black'],

  // ── Outfits ──────────────────────────────────────────────────────────
  'bridal-hair-styling-patna':      ['Saree look', 'Lehenga look'],
  'italian-bob-patna':              ['Saree look'],
  'layer-cut-patna':                ['Saree look', 'Casual look'],
  'korean-glass-hair-patna':        ['Saree look', 'Lehenga look'],
  'hair-gloss-patna':               ['Saree look', 'Lehenga look'],
  'hair-curling-patna':             ['Lehenga look', 'Western look'],
  'bridal-hair-trial-patna':        ['Lehenga look'],
  'shag-cut-patna':                 ['Western look'],
  'butterfly-cut-patna':            ['Western look'],
  'blow-dry-patna':                 ['Western look', 'Casual look'],
  'quick-styling-patna':            ['Casual look'],
  'u-cut-patna':                    ['Casual look'],
  'v-cut-patna':                    ['Casual look'],
  'hair-wash-conditioning-patna':   ['Casual look'],

  // ── Vibes ────────────────────────────────────────────────────────────
  'straight-cut-patna':             ['Minimal look'],
  'u-cut-patna':                    ['Minimal look'],
  'hair-wash-conditioning-patna':   ['Minimal look'],
  'quick-styling-patna':            ['Minimal look'],
  'blow-dry-patna':                 ['Minimal look'],
  'italian-bob-patna':              ['Elegant look'],
  'layer-cut-patna':                ['Elegant look', 'Cute look'],
  'balayage-patna':                 ['Elegant look'],
  'korean-glass-hair-patna':        ['Elegant look', 'Glam look'],
  'hair-gloss-patna':               ['Elegant look', 'Glam look'],
  'butterfly-cut-patna':            ['Cute look', 'Bold look'],
  'curtain-bangs-patna':            ['Cute look'],
  'hair-curling-patna':             ['Cute look', 'Glam look'],
  'bridal-hair-styling-patna':      ['Glam look', 'Luxury look'],
  'fashion-hair-color-patna':       ['Glam look', 'Bold look'],
  'ash-grey-hair-color-patna':      ['Bold look'],
  'shag-cut-patna':                 ['Bold look'],
  'pre-bridal-hair-package-patna':  ['Luxury look'],
  'olaplex-bond-repair-patna':      ['Luxury look'],
  'keratin-treatment-patna':        ['Luxury look'],
  'nano-plastia-treatment-patna':   ['Luxury look'],
  'hair-botox-patna':               ['Luxury look'],
};

const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));

let patched = 0;

for (const service of data) {
  const extra = ADDITIONS[service.slug];
  if (!extra) continue;

  if (!Array.isArray(service.idealFor)) {
    service.idealFor = [];
  }

  for (const keyword of extra) {
    if (!service.idealFor.includes(keyword)) {
      service.idealFor.push(keyword);
    }
  }

  patched++;
  console.log(`  ✓ ${service.slug}  →  ${service.idealFor.join(' | ')}`);
}

fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n', 'utf8');

console.log(`\nPatched ${patched} services in ${FILE}`);