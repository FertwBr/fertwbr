import fs from 'node:fs';
import path from 'node:path';

const README_PATH = path.resolve(process.cwd(), 'README.md');
const BASE_URL = 'https://fertwbr.com/content';

const APPS = [
  {
    key: 'COMPASS',
    url: `${BASE_URL}/PixelCompass/md/en/changelog.md`,
    mode: 'status'
  },
  {
    key: 'PULSE',
    url: `${BASE_URL}/PixelPulse/md/en/changelog.md`,
    mode: 'status'
  },
  {
    key: 'MEASURE',
    url: `${BASE_URL}/PixelMeasure/md/en/changelog.md`,
    mode: 'status'
  },
  {
    key: 'SITE',
    url: `${BASE_URL}/site/md/en/changelog.md`,
    mode: 'version'
  },
  {
    key: 'GEMINI',
    url: `${BASE_URL}/GeminiExpressive/md/en/changelog.md`,
    mode: 'version'
  }
];

const UNSTABLE_REGEX = /\b(alpha|beta|rc|release candidate|pre-release|preview)\b/i;

function parseChangelogVersions(markdown) {
  const headings = [...markdown.matchAll(/^##\s+(?:Version\s+)?(.+?)\s*$/gim)]
    .map((m) => m[1].trim())
    .filter((label) => /^\d+\.\d+/.test(label));

  if (headings.length === 0) return null;

  const latest = headings[0];
  const latestStable = headings.find((label) => !UNSTABLE_REGEX.test(label)) ?? null;
  const isLatestUnstable = UNSTABLE_REGEX.test(latest);

  return { latest, latestStable, isLatestUnstable };
}

function formatBadgeValue(parsed, mode) {
  if (!parsed) return null;

  if (mode === 'version') {
    const version = parsed.latestStable ?? parsed.latest;
    return `v${version}`;
  }

  if (!parsed.latestStable) {
    return `In Development (v${parsed.latest})`;
  }

  if (parsed.isLatestUnstable && parsed.latest !== parsed.latestStable) {
    return `Launched (v${parsed.latestStable} · v${parsed.latest})`;
  }

  return `Launched (v${parsed.latestStable})`;
}

async function fetchChangelog(url) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'fertwbr-profile-updater' }
    });
    if (!res.ok) {
      console.warn(`Skipping ${url} (HTTP ${res.status})`);
      return null;
    }
    const text = await res.text();
    if (text.trimStart().startsWith('<!DOCTYPE') || text.trimStart().startsWith('<html')) {
      console.warn(`Skipping ${url} (received HTML fallback instead of Markdown)`);
      return null;
    }
    return text;
  } catch (err) {
    console.warn(`Failed to fetch ${url}:`, err.message);
    return null;
  }
}

function replaceMarker(content, key, value) {
  const regex = new RegExp(`(<!--\\s*AUTO:${key}\\s*-->)[\\s\\S]*?(<!--\\s*/AUTO:${key}\\s*-->)`, 'g');
  return content.replace(regex, `$1${value}$2`);
}

async function main() {
  let readme = fs.readFileSync(README_PATH, 'utf8');
  const original = readme;

  for (const app of APPS) {
    const md = await fetchChangelog(app.url);
    if (!md) continue;

    const parsed = parseChangelogVersions(md);
    const formatted = formatBadgeValue(parsed, app.mode);
    if (!formatted) continue;

    console.log(`${app.key} -> ${formatted}`);
    readme = replaceMarker(readme, app.key, formatted);
  }

  if (readme !== original) {
    fs.writeFileSync(README_PATH, readme, 'utf8');
    console.log('README.md updated successfully.');
  } else {
    console.log('README.md already up to date.');
  }
}

main();