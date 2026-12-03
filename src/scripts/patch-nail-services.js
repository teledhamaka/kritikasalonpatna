// scripts/patch-nail-services.js
//
// One-off enrichment of nail_services.json.
// Adds outfit / vibe keywords to idealFor[] so the AI-driven scoring engine
// can match config values like "saree", "lehenga", "western", "casual",
// "cute", "glam" against real services.

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', '..', 'public', 'nail_services.json');

// slug → keywords to append to idealFor[]
const ADDITIONS = {
  'nail-cut-shaping-hands-patna':            ['Casual look', 'Everyday look'],
  'nail-polish-hands-patna':                 ['Casual look', 'Western look'],
  'nail-polish-combo-patna':                 ['Casual look'],
  'basic-manicure-patna':                    ['Casual look', 'Everyday look'],
  'classic-french-manicure-regular-patna':   ['Saree look', 'Lehenga look', 'Casual look'],
  'french-gel-manicure-patna':               ['Saree look', 'Lehenga look', 'Glam look'],
  'luxury-spa-manicure-patna':               ['Saree look', 'Lehenga look', 'Glam look', 'Bridal prep'],
  'basic-accent-nail-art-patna':             ['Cute look', 'Casual look'],
  'full-set-nail-art-patna':                 ['Saree look', 'Lehenga look', 'Cute look', 'Glam look', 'Western look'],
  'chrome-ombre-mirror-nails-patna':         ['Lehenga look', 'Western look', 'Glam look'],
  'cat-eye-magnetic-nails-patna':            ['Western look', 'Glam look'],
  'aura-nails-patna':                        ['Saree look', 'Western look', 'Casual look', 'Cute look'],
  'glazed-donut-nails-patna':                ['Saree look', 'Lehenga look', 'Western look', 'Casual look', 'Cute look'],
  'acrylic-nail-extensions-patna':           ['Western look', 'Glam look'],
  'gel-nail-extensions-patna':               ['Western look', 'Casual look'],
  'biab-builder-gel-nails-patna':            ['Western look', 'Casual look'],
  'bridal-nail-trial-consultation-patna':    ['Saree look', 'Lehenga look'],
  'luxury-bridal-nail-art-patna':            ['Saree look', 'Lehenga look', 'Glam look'],
  'bridal-nail-extensions-package-patna':    ['Saree look', 'Lehenga look', 'Glam look'],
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