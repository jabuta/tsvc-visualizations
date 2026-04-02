#!/usr/bin/env node
/**
 * validate-html.js — Pre-screenshot validation for TSVC visualization HTML files.
 *
 * Pure Node.js (no dependencies). Checks each HTML file for common issues that
 * cause rendering failures in headless Chrome screenshots.
 *
 * Usage:
 *   node images/validate-html.js --html-dir <path-to-html-dir>
 */

const fs = require('fs');
const path = require('path');

// ── CLI args ────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
function getArg(name) {
    const idx = args.indexOf(name);
    return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null;
}

const HTML_DIR = getArg('--html-dir');
if (!HTML_DIR) {
    console.error('Usage: node images/validate-html.js --html-dir <path>');
    process.exit(1);
}

const htmlDir = path.resolve(HTML_DIR);
if (!fs.existsSync(htmlDir)) {
    console.error(`Directory not found: ${htmlDir}`);
    process.exit(1);
}

const files = fs.readdirSync(htmlDir).filter(f => f.endsWith('.html'));
if (files.length === 0) {
    console.log('No HTML files found in ' + htmlDir);
    process.exit(0);
}

// ── Load known FA icon classes from all.min.css ─────────────────────────────
const IMAGES_DIR = path.join(__dirname);
const FA_CSS_PATH = path.join(IMAGES_DIR, 'node_modules', '@fortawesome', 'fontawesome-free', 'css', 'all.min.css');

let knownIcons = new Set();
if (fs.existsSync(FA_CSS_PATH)) {
    const css = fs.readFileSync(FA_CSS_PATH, 'utf-8');
    // Match .fa-XXXX class selectors (captures icon names like fa-heart, fa-user-doctor)
    const iconRegex = /\.(fa-[a-z0-9-]+)(?::before|,|\s|\{)/g;
    let m;
    while ((m = iconRegex.exec(css)) !== null) {
        knownIcons.add(m[1]);
    }
}
const hasIconDB = knownIcons.size > 0;

// ── Expected FA CSS path (relative href in HTML) ────────────────────────────
const CORRECT_FA_HREF = '../node_modules/@fortawesome/fontawesome-free/css/all.min.css';

// ── Emoji detection regex (covers common emoji Unicode ranges) ──────────────
const EMOJI_REGEX = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}\u{1FA00}-\u{1FA9F}\u{200D}\u{20E3}]/u;

// ── Validation ──────────────────────────────────────────────────────────────
let totalFails = 0;
let totalWarns = 0;

console.log(`Validating ${files.length} HTML file(s) in ${htmlDir}\n`);

for (const file of files) {
    const filePath = path.join(htmlDir, file);
    const html = fs.readFileSync(filePath, 'utf-8');
    const issues = []; // { level: 'FAIL'|'WARN', message }

    // ── Check 1: FA CSS link path ───────────────────────────────────────────
    const linkMatch = html.match(/href="([^"]*fontawesome[^"]*)"/i);
    if (!linkMatch) {
        issues.push({ level: 'FAIL', message: 'No Font Awesome CSS link found in <head>' });
    } else if (linkMatch[1] !== CORRECT_FA_HREF) {
        issues.push({
            level: 'FAIL',
            message: `FA CSS path is wrong: "${linkMatch[1]}"\n         Expected: "${CORRECT_FA_HREF}"`
        });
    }

    // ── Check 2: Validate icon classes exist in all.min.css ─────────────────
    const iconClassRegex = /fa-([a-z][a-z0-9-]*)/g;
    const usedIcons = new Set();
    let im;
    while ((im = iconClassRegex.exec(html)) !== null) {
        const cls = 'fa-' + im[1];
        // Skip FA prefix/style classes and CSS property names
        if (['fa-solid', 'fa-regular', 'fa-brands', 'fa-light', 'fa-thin', 'fa-duotone',
             'fa-sharp', 'fa-lg', 'fa-2x', 'fa-3x', 'fa-4x', 'fa-5x', 'fa-fw',
             'fa-spin', 'fa-pulse', 'fa-flip-horizontal', 'fa-flip-vertical',
             'fa-stack', 'fa-stack-1x', 'fa-stack-2x', 'fa-inverse',
             'fa-xs', 'fa-sm', 'fa-xl', 'fa-2xl',
             'fa-beat', 'fa-bounce', 'fa-fade', 'fa-shake',
             'fa-1x'].includes(cls)) continue;
        usedIcons.add(cls);
    }

    if (hasIconDB && usedIcons.size > 0) {
        for (const icon of usedIcons) {
            if (!knownIcons.has(icon)) {
                issues.push({ level: 'WARN', message: `Icon class "${icon}" not found in all.min.css` });
            }
        }
    }

    // ── Check 3: No emoji characters ────────────────────────────────────────
    // Search line by line so we can report context
    const lines = html.split('\n');
    for (let i = 0; i < lines.length; i++) {
        if (EMOJI_REGEX.test(lines[i])) {
            const emojiMatch = lines[i].match(EMOJI_REGEX);
            issues.push({
                level: 'FAIL',
                message: `Emoji character found on line ${i + 1}: "${emojiMatch[0]}" — use Font Awesome icon instead`
            });
        }
    }

    // ── Check 4: .container element exists ──────────────────────────────────
    if (!html.includes('class="container"') && !html.match(/class="[^"]*\bcontainer\b[^"]*"/)) {
        issues.push({ level: 'FAIL', message: 'No element with class "container" found' });
    }

    // ── Check 5: body has width: 600px ──────────────────────────────────────
    const bodyWidthMatch = html.match(/body\s*\{[^}]*width:\s*600px/s);
    if (!bodyWidthMatch) {
        issues.push({ level: 'FAIL', message: 'body does not have width: 600px' });
    }

    // ── Check 6: Footer with thestartupvc.com ───────────────────────────────
    if (!html.includes('thestartupvc.com')) {
        issues.push({ level: 'FAIL', message: 'Footer missing "thestartupvc.com" branding' });
    }

    // ── Check 7: Warn on legacy "fas" prefix ────────────────────────────────
    const fasMatch = html.match(/\bfas\b/);
    if (fasMatch) {
        issues.push({ level: 'WARN', message: 'Legacy "fas" prefix used — prefer "fa-solid" (FA7 canonical)' });
    }

    // ── Report ──────────────────────────────────────────────────────────────
    const fails = issues.filter(i => i.level === 'FAIL');
    const warns = issues.filter(i => i.level === 'WARN');
    totalFails += fails.length;
    totalWarns += warns.length;

    if (issues.length === 0) {
        console.log(`  PASS  ${file}`);
    } else {
        const status = fails.length > 0 ? 'FAIL' : 'WARN';
        console.log(`  ${status}  ${file}`);
        for (const issue of issues) {
            console.log(`         [${issue.level}] ${issue.message}`);
        }
    }
}

// ── Summary ─────────────────────────────────────────────────────────────────
console.log(`\n── Summary: ${files.length} files, ${totalFails} failure(s), ${totalWarns} warning(s)`);

if (totalFails > 0) {
    console.log('\nFix all FAIL issues before running screenshot.js.');
    process.exit(1);
}

if (totalWarns > 0) {
    console.log('\nWarnings are non-blocking but should be reviewed.');
}

process.exit(0);
