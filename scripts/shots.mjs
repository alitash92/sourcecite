// One-off screenshot capture for the audit. Not part of the app/build.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:4830';
const OUT = new URL('../screenshots-audit/', import.meta.url).pathname;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars'],
});

async function shot(name, path, { width = 1600, height = 1000, full = false, session = false, wait = 700, action } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  if (session) {
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('sourcecite.session', JSON.stringify({ name: 'Care Team', email: 'care.team@sourcecite.health', ts: Date.now() }));
    });
  }
  await page.goto(BASE + path, { waitUntil: 'networkidle0' });
  if (action) await action(page);
  await new Promise((r) => setTimeout(r, wait));
  await page.screenshot({ path: OUT + name, fullPage: full });
  console.log('saved', name);
  await page.close();
}

// Landing — wait long enough for the live-demo card to finish playing.
await shot('v3-landing-1600.png', '/', { full: true, wait: 5200 });
await shot('v3-landing-hero-1600.png', '/', { wait: 5200 });
await shot('v3-landing-mobile-390.png', '/', { width: 390, height: 1500, full: true, wait: 5200 });
await shot('v3-signin-1600.png', '/signin', { wait: 5000 });
await shot('v3-dashboard-1600.png', '/dashboard', { session: true, wait: 1100 });
await shot('v3-ask-welcome-1600.png', '/ask?category=payer', { session: true });
await shot('v3-ask-answer-1600.png', '/ask?category=payer', {
  session: true, height: 1400, wait: 1700,
  action: async (page) => {
    await page.waitForSelector('.ex-item');
    await page.click('.ex-item');
    await page.waitForSelector('.ans-card', { timeout: 8000 });
    await page.waitForSelector('.src-doc-text', { timeout: 8000 }).catch(() => {});
  },
});
await shot('v3-ask-abstain-1600.png', '/ask?category=records', {
  session: true, wait: 1600,
  action: async (page) => {
    await page.waitForSelector('.ex-item.abstain');
    await page.click('.ex-item.abstain');
    await page.waitForSelector('.abstain-card', { timeout: 8000 });
  },
});

await browser.close();
console.log('done');
