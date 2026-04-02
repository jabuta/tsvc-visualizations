# tsvc-visualizations

A Claude Code skill that generates TSVC-branded chart visualizations (English + Spanish) from article research data. Part of [The Startup VC](https://thestartupvc.com) content pipeline.

---

## What It Does

Given an article slug, the skill:

1. **Scans** research files and the final article for chart-worthy data
2. **Presents** 3–5 ranked chart options for your selection
3. **Generates** bilingual HTML chart templates (EN + ES) with TSVC branding
4. **Screenshots** them to PNG via Playwright (headless Chrome, 2× DPI)
5. **Generates** a 1200×630 featured thumbnail using Sharp compositing
6. **Inserts** image references into the article's `04-final.md`

---

## Installation

### Requirements

- [Claude Code](https://claude.ai/code) with CLI (`claude` on your PATH)
- Node.js 18+
- A Claude Code project with articles in `output/<slug>/`

### Option 1 — One-liner (recommended)

From your project root:

```bash
curl -fsSL https://raw.githubusercontent.com/jabuta/tsvc-visualizations/main/setup.sh | bash
```

This copies the skill files into `.claude/skills/create-visualizations/` and installs Node dependencies. Claude Code auto-discovers skills in that directory — no settings changes needed.

### Option 2 — Clone and run

```bash
git clone https://github.com/jabuta/tsvc-visualizations.git
bash tsvc-visualizations/setup.sh /path/to/your/project
```

### Option 3 — Manual

1. Create the skill directory inside your project:
   ```bash
   mkdir -p .claude/skills/create-visualizations
   ```

2. Copy all files from this repo into it:
   ```bash
   cp SKILL.md screenshot.js validate-html.js generate-thumbnail.js package.json logo.svg \
     .claude/skills/create-visualizations/
   ```

3. Install Node dependencies:
   ```bash
   cd .claude/skills/create-visualizations
   npm install
   npx playwright install chromium
   ```

### How discovery works

Claude Code scans `.claude/skills/*/SKILL.md` at session start and registers each skill as a `/skill-name` command automatically. No `settings.json` changes are required.

---

## Usage

Open your project in Claude Code, then run:

```
/create-visualizations [slug]
```

Example:

```
/create-visualizations startup-accelerator-programs
```

**Prerequisites — your article pipeline must have run first:**

| File | Required | Description |
|------|----------|-------------|
| `output/<slug>/04-final.md` | Yes | Finalized article |
| `output/<slug>/02-research/*.md` | Yes | Per-section research files |
| `UNSPLASH_ACCESS_KEY` in `.env` | Optional | Stock photo for thumbnail |
| `PEXELS_API_KEY` in `.env` | Optional | Fallback stock photo source |

---

## Output Structure

```
output/<slug>/
└── images/
    ├── html/                        # Chart HTML templates (EN + ES)
    │   ├── <slug>-bars-en.html
    │   ├── <slug>-bars-es.html
    │   └── ...
    ├── output/                      # Final PNG files
    │   ├── <slug>-bars-en.png
    │   ├── <slug>-bars-es.png
    │   ├── <slug>-thumbnail.png     # 1200×630 EN featured image
    │   └── <slug>-thumbnail-es.png  # 1200×630 ES featured image
    ├── chart-manifest.json          # Internal chart specs handoff
    └── metadata.json                # Handoff manifest for upload scripts
```

### metadata.json schema

```json
{
  "slug": "startup-accelerator-programs",
  "thumbnail": "output/startup-accelerator-programs-thumbnail.png",
  "charts_en": ["output/startup-accelerator-programs-bars-en.png"],
  "charts_es": ["output/startup-accelerator-programs-bars-es.png"]
}
```

---

## Files in This Repo

| File | Purpose |
|------|---------|
| `SKILL.md` | Claude Code skill — full pipeline prompt |
| `screenshot.js` | Playwright runner: local HTTP server → screenshots all `html/*.html` to `output/*.png` |
| `validate-html.js` | Pre-screenshot validator: checks FA paths, icon classes, emoji, `.container` class, body width |
| `generate-thumbnail.js` | Sharp compositor: stock photo + SVG overlay + logo → 1200×630 PNG |
| `package.json` | Node deps: playwright, sharp, @fortawesome/fontawesome-free |
| `logo.svg` | TSVC logo used in chart footers and thumbnails |
| `setup.sh` | Installer: copies files into a Claude Code project |

---

## Running the JS Tools Standalone

The Node scripts work independently of Claude Code:

```bash
# Validate HTML files before screenshotting
node validate-html.js --html-dir path/to/html/

# Screenshot all HTML files → PNG
node screenshot.js --html-dir path/to/html/ --output-dir path/to/output/

# Generate thumbnails (run from inside an images/ directory)
cd output/<slug>/images
node generate-thumbnail.js <slug>
node generate-thumbnail.js <slug> --force   # overwrite existing
```

---

## Brand Spec

| Token | Value |
|-------|-------|
| Primary teal | `#00C9A7` |
| Primary dark | `#00b396` |
| Body text | `#333333` |
| Body width | `600px` (fixed) |
| Font | Montserrat → system-ui fallback |
| Icons | Font Awesome 7 (`fa-solid`) — no emoji |
| Thumbnail canvas | `1200 × 630 px` |

---

## License

MIT
