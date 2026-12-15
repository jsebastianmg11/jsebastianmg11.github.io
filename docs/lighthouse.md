# Lighthouse history

Measured on the live site with Lighthouse (mobile = simulated mid-range
phone on slow 4G). One row per milestone; older rows are kept.

| Date       | Milestone                | Run     | Perf | A11y | BP  | SEO | LCP   | Weight  |
|------------|--------------------------|---------|------|------|-----|-----|-------|---------|
| 2026-12-15 | Lesson 1: layout, deploy | Mobile  | 100  | 100  | 100 | 100 | 0.9 s | 135 KiB |
| 2026-12-15 | Lesson 1: layout, deploy | Desktop | 100  | 100  | 100 | 100 | 0.3 s | 135 KiB |

## Known, accepted warnings

- Cache lifetime: GitHub Pages sets a 10-minute cache that cannot be changed.
  Built CSS and font files have unique names per build, so this only costs
  repeat visitors a re-check, not a re-download of changed files.
- One render-blocking stylesheet: small; Astro can inline it if it ever matters.
