#!/usr/bin/env node
/**
 * Summarize exported Lighthouse JSON reports without adding a project dependency.
 * Usage: node scripts/summarize-lighthouse.mjs baseline-1.json baseline-2.json candidate-1.json
 */
import fs from 'node:fs';

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: node scripts/summarize-lighthouse.mjs <report.json> [report.json ...]');
  process.exit(1);
}

function auditValue(report, id) {
  const audit = report.audits?.[id];
  return typeof audit?.numericValue === 'number' ? audit.numericValue : null;
}

for (const file of files) {
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  const requests = report.audits?.['network-requests']?.details?.items ?? [];
  const jsBytes = requests.reduce((total, item) => {
    const isScript = item.resourceType === 'Script' || /javascript|ecmascript/i.test(item.mimeType ?? '');
    return total + (isScript ? (item.transferSize ?? 0) : 0);
  }, 0);
  const score = report.categories?.performance?.score;
  const lcp = auditValue(report, 'largest-contentful-paint');
  const cls = auditValue(report, 'cumulative-layout-shift');
  const tbt = auditValue(report, 'total-blocking-time');

  console.log(`\n${file}`);
  console.log(`  URL: ${report.finalDisplayedUrl ?? report.requestedUrl ?? 'unknown'}`);
  console.log(`  Lighthouse performance: ${score == null ? 'n/a' : `${Math.round(score * 100)}/100`}`);
  console.log(`  JavaScript transferred: ${(jsBytes / 1024).toFixed(1)} KiB`);
  console.log(`  LCP: ${lcp == null ? 'n/a' : `${(lcp / 1000).toFixed(2)} s`}`);
  console.log(`  CLS: ${cls == null ? 'n/a' : cls.toFixed(3)}`);
  console.log(`  TBT (lab proxy, not INP): ${tbt == null ? 'n/a' : `${Math.round(tbt)} ms`}`);
}
