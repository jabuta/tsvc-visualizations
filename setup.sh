#!/usr/bin/env bash
# setup.sh — Install the create-visualizations skill into a Claude Code project
#
# Usage:
#   bash setup.sh                   # installs into current directory
#   bash setup.sh /path/to/project  # installs into specified project
#
# What it does:
#   1. Creates .claude/skills/create-visualizations/ in your project
#   2. Copies all skill files there
#   3. Installs Node.js dependencies (playwright, sharp, fontawesome)
#   4. Installs Playwright's Chromium browser
#
# After running, open your project in Claude Code and use /create-visualizations

set -euo pipefail

# ── Resolve target project ──────────────────────────────────────────────────
TARGET="${1:-$(pwd)}"
TARGET="$(cd "$TARGET" && pwd)"   # normalize to absolute path

SKILL_DIR="$TARGET/.claude/skills/create-visualizations"

echo ""
echo "Installing create-visualizations skill"
echo "Target: $SKILL_DIR"
echo ""

# ── Locate script source ─────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# ── Create skill directory ────────────────────────────────────────────────────
mkdir -p "$SKILL_DIR"

# ── Copy skill files ──────────────────────────────────────────────────────────
FILES=(SKILL.md screenshot.js validate-html.js generate-thumbnail.js package.json logo.svg)
for f in "${FILES[@]}"; do
    if [ -f "$SCRIPT_DIR/$f" ]; then
        cp "$SCRIPT_DIR/$f" "$SKILL_DIR/$f"
        echo "  copied  $f"
    else
        echo "  MISSING $f — skipped (download may be incomplete)"
    fi
done

echo ""

# ── Install Node dependencies ─────────────────────────────────────────────────
if command -v node >/dev/null 2>&1; then
    echo "Installing Node.js dependencies..."
    cd "$SKILL_DIR"
    npm install --silent
    echo "  done (playwright, sharp, @fortawesome/fontawesome-free)"

    echo ""
    echo "Installing Playwright Chromium..."
    npx playwright install chromium 2>&1 | tail -3
    echo "  done"
else
    echo "Node.js not found — skipping npm install."
    echo "Run manually before first use:"
    echo "  cd $SKILL_DIR && npm install && npx playwright install chromium"
fi

echo ""
echo "Done. Open your project in Claude Code and run:"
echo "  /create-visualizations <slug>"
echo ""
echo "The skill is auto-discovered — no settings changes needed."
echo ""
