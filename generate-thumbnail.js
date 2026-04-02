'use strict';

/**
 * generate-thumbnail.js — TSVC Sharp compositing script
 *
 * Generates bilingual 1200x630 featured thumbnails for TSVC articles.
 *
 * Usage (run from output/<slug>/images/ after being copied there):
 *   node generate-thumbnail.js <slug> [--force]
 *
 * Reads:
 *   featured-photo.jpg         — stock photo background (required)
 *   ../thumbnail-tagline.txt   — EN tagline (fallback: derive from slug)
 *   ../thumbnail-tagline-es.txt — ES tagline (fallback: derive from slug)
 *   logo-cache.png             — cached logo (created on first run)
 *
 * Outputs:
 *   output/<slug>-thumbnail.png     — English featured image
 *   output/<slug>-thumbnail-es.png  — Spanish featured image
 */

const sharp = require('sharp');
const path  = require('path');
const fs    = require('fs');

// ── CLI args ─────────────────────────────────────────────────────────────────

const args  = process.argv.slice(2);
const slug  = args.find(a => !a.startsWith('--'));
const force = args.includes('--force');

if (!slug) {
  console.error('Usage: node generate-thumbnail.js <slug> [--force]');
  console.error('');
  console.error('  slug    Article slug (used for output filenames)');
  console.error('  --force Re-generate even if output files already exist');
  process.exit(1);
}

// ── Paths ─────────────────────────────────────────────────────────────────────
// __dirname = output/<slug>/images/ when script is run from there

const PHOTO_PATH     = path.join(__dirname, 'featured-photo.jpg');
const TAGLINE_EN     = path.join(__dirname, '..', 'thumbnail-tagline.txt');
const TAGLINE_ES     = path.join(__dirname, '..', 'thumbnail-tagline-es.txt');
const LOGO_CACHE     = path.join(__dirname, 'logo-cache.png');
const OUTPUT_DIR     = path.join(__dirname, 'output');
const OUTPUT_EN      = path.join(OUTPUT_DIR, slug + '-thumbnail.png');
const OUTPUT_ES      = path.join(OUTPUT_DIR, slug + '-thumbnail-es.png');

// ── Brand constants ───────────────────────────────────────────────────────────

const CANVAS_W   = 1200;
const CANVAS_H   = 630;
const BOX_W      = 800;
const BOX_PAD_H  = 56;   // horizontal padding inside box
const BOX_PAD_V  = 44;   // vertical padding inside box
const ACCENT_H   = 4;
const ACCENT_GAP = 12;
const LOGO_W     = 180;
const LOGO_PAD   = 28;
const BOX_COLOR  = '#0e0d13';
const BOX_OPACITY = 0.90;
const ACCENT_COLOR = '#00C9A7'; // TSVC primary teal

// ── TSVC logo (base64 SVG) ────────────────────────────────────────────────────
// Same SVG embedded in SKILL.md chart boilerplate footer (section 3.3)

const LOGO_SVG_BASE64 = 'PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMDAgNzgiPjxzdHlsZT4uc3Qwe2ZpbGwtcnVsZTpldmVub2RkO2NsaXAtcnVsZTpldmVub2RkO2ZpbGw6IzQ0NDU0NTt9LnN0MXtmaWxsLXJ1bGU6ZXZlbm9kZDtjbGlwLXJ1bGU6ZXZlbm9kZDtmaWxsOiMyOERGOEQ7fTwvc3R5bGU+PGc+PGcgaWQ9IlRoZV9TdGFydHVwX1ZDIj48Zz48cGF0aCBjbGFzcz0ic3QwIiBkPSJNNzkuNCwyMi4xaDEuOVY4LjZoNC43VjdINzQuN3YxLjZoNC43VjIyLjF6IE05MC42LDE0YzEtMC45LDIuMS0xLjQsMy4yLTEuNGMxLjYsMCwyLjUsMC44LDIuNSwyLjV2N2gxLjkgdi02LjljMC0yLjctMS40LTQuMS00LjEtNC4xYy0xLjQsMC0yLjUsMC40LTMuNCwxLjJWN2gtMS45djE1aDEuOVYxNHogTTExMC4zLDIxLjZ2LTEuNmMtMSwwLjMtMi4xLDAuNC0zLjQsMC40IGMtMi42LDAtNC0xLjEtNC0zLjRoNy44YzAuMS0wLjUsMC4xLTEsMC4xLTEuNGMwLTMuMS0xLjYtNC43LTQuNy00LjdjLTMuNCwwLTUuMSwxLjgtNS4xLDUuNGMwLDMuOCwxLjksNS42LDUuNyw1LjYgQzEwOC4xLDIyLjEsMTA5LjMsMjEuOSwxMTAuMywyMS42eiBNMTA2LjEsMTIuNmMxLjksMCwyLjgsMSwyLjgsMi45aC02QzEwMy4xLDEzLjUsMTA0LjIsMTIuNiwxMDYuMSwxMi42eiBNOTEuMSw0NS4yaC01LjEgYy0yLjcsMC00LTEuMi00LTMuN2MwLTMuMiwyLjgtNC44LDguMy00LjhjMy43LDAsNy4xLDAuNiwxMC40LDEuOFYzM2MtMy4zLTEuMS02LjgtMS42LTEwLjQtMS42Yy05LjYsMC0xNC4zLDMuNC0xNC4zLDEwLjEgYzAsNi4xLDMuNCw5LjIsMTAuMSw5LjJoNS4xYzMuMSwwLDQuNiwxLjIsNC42LDMuN2MwLDMuNC0yLjUsNS03LjUsNWMtNC4xLDAtNy45LTAuNi0xMS4xLTEuOFY2M2MzLjMsMS4xLDcsMS42LDExLjEsMS42IGM5LjEsMCwxMy42LTMuNCwxMy42LTEwLjNDMTAxLjgsNDguMiw5OC4yLDQ1LjIsOTEuMSw0NS4yeiBNMTEwLjgsMzYuNWgtNC41djIxLjRjMCw0LjMsMiw2LjUsNi4xLDYuNWg1LjR2LTQuOGgtMi41IGMtMS45LDAtMi45LTEuMS0yLjktMy40VjQ1LjJoNS40di00LjhoLTYuMUwxMTAuOCwzNi41eiBNMTMxLjUsNDAuNGMtMi42LDAtNS41LDAuNC04LjgsMS4xdjQuOGMzLjItMC44LDYuMS0xLjEsOC44LTEuMSBjMy4xLDAsNC43LDEuMSw0LjcsMy4ydjEuOGMtMS42LTAuMy0zLjMtMC41LTQuOS0wLjVjLTcsMC0xMC41LDIuNC0xMC41LDcuMmMwLDUsMi45LDcuNSw4LjgsNy41YzIuNSwwLDQuOC0wLjcsNi45LTIuMmwyLjIsMi4yIGgzLjVWNDguM0MxNDIuMiw0MywxMzguNiw0MC40LDEzMS41LDQwLjR6IE0xMzYuMSw1OC4yYy0xLjcsMS4zLTMuNiwxLjktNS42LDEuOWMtMi40LDAtMy43LTEuMS0zLjctMy4yYzAtMiwxLjUtMyw0LjQtMyBjMS43LDAsMy40LDAuMiw0LjksMC41VjU4LjJ6IE0xNTIuNCw0MC40aC00Ljd2MjRoNi4xVjQ4LjFjMS44LTEuOSwzLjgtMi44LDYuMS0yLjh2LTQuOWMtMi40LDAtNC42LDEtNi43LDMuMUwxNTIuNCw0MC40eiBNMTY3LjUsMzYuNUgxNjN2MjEuNGMwLDQuMywyLDYuNSw2LjEsNi41aDUuNHYtNC44aC0yLjVjLTEuOSwwLTIuOS0xLjEtMi45LTMuNFY0NS4yaDUuNHYtNC44aC02LjFMMTY3LjUsMzYuNXogTTE5My43LDU3LjEgYy0yLDEuNi00LjEsMi40LTYsMi40Yy0yLjMsMC0zLjUtMS4zLTMuNS00VjQwLjRoLTYuMXYxNS4zYzAsNS44LDIuNSw4LjcsNy40LDguN2MzLjEsMCw2LTEsOC44LTMuMWwwLjcsMy4xaDQuN3YtMjRoLTYuMVY1Ny4xeiBNMjE1LjQsNDAuNGMtMy42LDAtNi45LDAuMy0xMC4xLDF2MzEuN2g2LjF2LTkuOGMxLjcsMC44LDMuMywxLjEsNC45LDEuMWM3LjYsMCwxMS40LTQuMiwxMS40LTEyLjYgQzIyNy42LDQ0LjIsMjIzLjUsNDAuNCwyMTUuNCw0MC40eiBNMjE2LjIsNTkuNGMtMS43LDAtMy40LTAuNC00LjktMS4yVjQ1LjZjMS4xLTAuMiwyLjYtMC4zLDQuMy0wLjNjNCwwLDYsMi4yLDYsNi41IEMyMjEuNiw1Ni44LDIxOS44LDU5LjQsMjE2LjIsNTkuNHogTTI1MS40LDU2LjdsLTEwLjItMjUuMUgyMzRsMTMuOCwzMi43aDYuNWwxNC40LTMyLjdoLTcuMkwyNTEuNCw1Ni43eiBNMjg3LjgsMzYuNyBjMy4zLDAsNi4zLDAuNiw5LjIsMS44VjMzYy0yLjgtMS4xLTYtMS42LTkuNi0xLjZjLTExLjgsMC0xNy43LDUuNC0xNy43LDE2LjFjMCwxMS40LDUuOSwxNywxNy43LDE3YzMuNiwwLDYuOC0wLjUsOS42LTEuNnYtNS41IGMtMi44LDEuMiw1LjksMS44LTkuMiwxLjhjLTcuOSwwLTExLjgtMy45LTExLjgtMTEuOEMyNzYsNDAuMywyODAsMzYuNywyODcuOCwzNi43eiIvPjwvZz48L2c+PGcgaWQ9IlMiPjxnPjxwYXRoIGNsYXNzPSJzdDEiIGQ9Ik02Mi41LDQ0LjlMNDUuOCwyNy41bDEyLjItMTIuNmMxLjQtMS41LDEuOC0zLjYsMS01LjVjLTAuOC0xLjktMi42LTMuMS00LjYtMy4xSDI0LjUgYy0wLjYsMC0xLjEsMC4yLTEuNSwwLjZsMCwwYzAsMCwwLDAsMCwwLjFjMCwwLDAtMC4xLDAsMEw0LjgsMjUuOGMwLDAsMCwwLjEtMC4xLDAuMWMwLDAtMC4xLDAtMC4xLDAuMWMtMC44LDAuOC0wLjgsMi4yLDAsMyBsMTYuOSwxNy41TDEwLjYsNTcuOGMtMS42LDEuNy0yLjEsNC4xLTEuMiw2LjJjMC45LDIuMiwyLjksMy41LDUuMywzLjVoMjcuOWMwLjYsMCwxLjEtMC4yLDEuNS0wLjZsMCwwYzAsMCwwLDAsMC4xLTAuMSBjMCwwLDAsMCwwLjEsMGwxOC0xOC43YzAsMCwwLTAuMSwwLjEtMC4xYzAsMCwwLjEsMCwwLjEtMC4xbDAsMEM2My4zLDQ3LjEsNjMuMyw0NS43LDYyLjUsNDQuOXogTTQyLjgsMzAuNmwxMy4xLDEzLjZIMjkuNiBMNDIuOCwzMC42eiBNNTUsMTEuMWMwLjEsMC4yLDAuMSwwLjUtMC4xLDAuOEw0Mi44LDI0LjRMMjkuNSwxMC42aDI0LjhDNTQuNywxMC42LDU0LjksMTAuOSw1NSwxMS4xeiBNMjQuNSwxMS42bDEzLjIsMTMuN0gxMS4yIEwyNC41LDExLjZ6IE0zNy43LDI5LjZMMjUuNiw0Mi4ybC0xLjIsMS4yTDExLjIsMjkuNkgzNy43eiBNMTMuNCw2Mi40Yy0wLjEtMC4zLTAuMy0wLjksMC4zLTEuNmwxMC44LTExLjJsMTMuMSwxMy42SDE0LjcgQzEzLjgsNjMuMiwxMy41LDYyLjYsMTMuNCw2Mi40eiBNNDIuNyw2Mi4zTDI5LjQsNDguNWgyNi41TDQyLjcsNjIuM3oiLz48L2c+PC9nPjwvZz48L3N2Zz4K';

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Escape XML special characters for safe embedding in SVG text nodes.
 */
function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Derive a simple tagline from a slug when tagline files are missing.
 * Replaces hyphens with spaces, title-cases, caps all, takes first 4 words.
 */
function taglineFromSlug(s) {
  return s
    .split('-')
    .slice(0, 4)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .toUpperCase();
}

/**
 * Split word array into n groups that minimise the length of the longest group.
 * Balanced line widths allow the font size to be as large as possible.
 * Adapted from NBS process-images.js.
 */
function splitMinMax(words, n) {
  if (n === 1) return [words.join(' ')];
  if (n >= words.length) return words.map(w => w);
  let best    = null;
  let bestMax = Infinity;
  function recurse(remaining, groups, current) {
    if (groups === 1) {
      const candidate = [...current, remaining.join(' ')];
      const max       = Math.max(...candidate.map(l => l.length));
      if (max < bestMax) { bestMax = max; best = candidate; }
      return;
    }
    const stop = remaining.length - groups + 1;
    for (let i = 1; i <= stop; i++) {
      recurse(remaining.slice(i), groups - 1, [...current, remaining.slice(0, i).join(' ')]);
    }
  }
  recurse(words, n, []);
  return best;
}

/**
 * Calculate optimal line splits and font size to fill availW × availH.
 * CHAR_RATIO: bold Arial uppercase char width ≈ fontSize × 0.65.
 * Returns { lines, fontSize, lineHeight }.
 * Adapted from NBS process-images.js.
 */
function calcLayout(tagline, availW, availH) {
  const CHAR_RATIO   = 0.65;
  const LINE_SPACING = 1.30;
  const ACCENT_SPACE = 26;  // px reserved for accent bar + gap above first line
  const MAX_FONT     = 88;
  const MIN_FONT     = 22;

  const words = tagline.split(' ');
  let best = null;

  for (let n = 1; n <= Math.min(3, words.length); n++) {
    const lines       = splitMinMax(words, n);
    const longestChars = Math.max(...lines.map(l => l.length));
    const fontByW     = availW / (longestChars * CHAR_RATIO);
    const fontSize    = Math.min(MAX_FONT, Math.max(MIN_FONT, fontByW));
    const totalH      = n * fontSize * LINE_SPACING + ACCENT_SPACE;
    if (totalH <= availH && (!best || fontSize > best.fontSize)) {
      best = {
        lines,
        fontSize:   Math.floor(fontSize),
        lineHeight: Math.round(fontSize * LINE_SPACING),
      };
    }
  }

  if (!best) {
    const lines    = splitMinMax(words, 3);
    const fontSize = MIN_FONT;
    best = { lines, fontSize, lineHeight: Math.round(fontSize * LINE_SPACING) };
  }

  return best;
}

/**
 * Get (or create) the cached TSVC logo as a PNG buffer.
 * Converts the embedded base64 SVG to a raster PNG via Sharp, resizes to LOGO_W.
 */
async function getLogo() {
  if (fs.existsSync(LOGO_CACHE)) {
    return fs.readFileSync(LOGO_CACHE);
  }
  console.log('[thumbnail] Generating logo cache from embedded SVG...');
  const svgBuffer  = Buffer.from(LOGO_SVG_BASE64, 'base64');
  const pngBuffer  = await sharp(svgBuffer).resize(LOGO_W, null).png().toBuffer();
  fs.writeFileSync(LOGO_CACHE, pngBuffer);
  return pngBuffer;
}

/**
 * Build an SVG string for the dark box overlay, accent bar, and tagline text.
 */
function buildSvgOverlay(tagline) {
  const textAvailW = BOX_W - BOX_PAD_H * 2;                          // 688px
  const textAvailH = 340 - BOX_PAD_V * 2 - ACCENT_H - ACCENT_GAP;  // max box height

  const { lines, fontSize, lineHeight } = calcLayout(tagline, textAvailW, textAvailH);

  const totalTextH = lines.length * lineHeight;
  const boxH  = BOX_PAD_V * 2 + ACCENT_H + ACCENT_GAP + totalTextH;
  const boxX  = Math.round((CANVAS_W - BOX_W) / 2);    // 200
  const boxY  = Math.round((CANVAS_H - boxH) / 2);

  // Accent bar — centred horizontally within the image
  const accentW = Math.round(fontSize * 1.1);
  const accentX = 600 - Math.round(accentW / 2);
  const accentY = boxY + BOX_PAD_V;

  // First line baseline (fontSize below accent bottom + gap)
  const textBaseY = accentY + ACCENT_H + ACCENT_GAP + fontSize;

  const textElements = lines
    .map((line, i) =>
      `<text
        x="600"
        y="${textBaseY + i * lineHeight}"
        text-anchor="middle"
        font-family="Arial, Helvetica, sans-serif"
        font-size="${fontSize}"
        font-weight="bold"
        fill="white"
        letter-spacing="2">${escapeXml(line)}</text>`
    )
    .join('\n      ');

  return `<svg width="${CANVAS_W}" height="${CANVAS_H}" xmlns="http://www.w3.org/2000/svg">
  <!-- Centred dark box -->
  <rect x="${boxX}" y="${boxY}" width="${BOX_W}" height="${boxH}"
        fill="${BOX_COLOR}" fill-opacity="${BOX_OPACITY}" rx="6"/>
  <!-- TSVC teal accent bar above text -->
  <rect x="${accentX}" y="${accentY}" width="${accentW}" height="${ACCENT_H}"
        rx="2" fill="${ACCENT_COLOR}"/>
  <!-- Tagline — white, dynamically sized -->
  ${textElements}
</svg>`;
}

/**
 * Composite one thumbnail: background photo + SVG overlay + logo → PNG file.
 */
async function compositeThumbnail(bgBuffer, tagline, logoBuffer, outputPath) {
  const svgOverlay = buildSvgOverlay(tagline);

  // Get logo height to position bottom-left
  const logoMeta  = await sharp(logoBuffer).metadata();
  const logoH     = logoMeta.height;

  await sharp(bgBuffer)
    .composite([
      { input: Buffer.from(svgOverlay), top: 0, left: 0 },
      { input: logoBuffer, top: CANVAS_H - logoH - LOGO_PAD, left: LOGO_PAD },
    ])
    .png()
    .toFile(outputPath);
}

// ── Main ──────────────────────────────────────────────────────────────────────

(async () => {
  // Idempotency gate — skip if EN output exists and --force not passed
  if (!force && fs.existsSync(OUTPUT_EN)) {
    console.log(`[thumbnail] SKIPPED — ${slug}-thumbnail.png already exists (use --force to regenerate)`);
    process.exit(0);
  }

  // Verify required background photo
  if (!fs.existsSync(PHOTO_PATH)) {
    console.error('[thumbnail] ERROR: featured-photo.jpg not found.');
    console.error('[thumbnail] Fetch a stock photo and save it as featured-photo.jpg before running this script.');
    process.exit(1);
  }

  // Read taglines (with slug-based fallback)
  let taglineEn, taglineEs;
  try {
    taglineEn = fs.readFileSync(TAGLINE_EN, 'utf8').trim().toUpperCase();
  } catch {
    taglineEn = taglineFromSlug(slug);
    console.warn(`[thumbnail] WARN: thumbnail-tagline.txt not found — using slug fallback: "${taglineEn}"`);
  }
  try {
    taglineEs = fs.readFileSync(TAGLINE_ES, 'utf8').trim().toUpperCase();
  } catch {
    taglineEs = taglineFromSlug(slug);
    console.warn(`[thumbnail] WARN: thumbnail-tagline-es.txt not found — using slug fallback: "${taglineEs}"`);
  }

  // Ensure output directory exists
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Resize background photo to exactly 1200x630
  console.log('[thumbnail] Resizing background photo...');
  const bgBuffer = await sharp(PHOTO_PATH)
    .resize(CANVAS_W, CANVAS_H, { fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();

  // Get/cache logo
  const logoBuffer = await getLogo();

  // Generate EN thumbnail
  console.log(`[thumbnail] Compositing EN thumbnail: "${taglineEn}"`);
  await compositeThumbnail(bgBuffer, taglineEn, logoBuffer, OUTPUT_EN);

  // Generate ES thumbnail
  console.log(`[thumbnail] Compositing ES thumbnail: "${taglineEs}"`);
  await compositeThumbnail(bgBuffer, taglineEs, logoBuffer, OUTPUT_ES);

  console.log(`[thumbnail] Thumbnails: ${slug}-thumbnail.png and ${slug}-thumbnail-es.png (${CANVAS_W}x${CANVAS_H})`);
})().catch(err => {
  console.error(`[thumbnail] Fatal error: ${err.message}`);
  process.exit(1);
});
