# Lighthouse history

Measured on the live site with Lighthouse (mobile = simulated mid-range
phone on slow 4G). One block of rows per milestone; older rows are kept.

| Date       | Milestone                | Page       | Run     | Perf | A11y | BP  | SEO | LCP   | CLS   | Weight  |
|------------|--------------------------|------------|---------|------|------|-----|-----|-------|-------|---------|
| 2026-12-15 | Lesson 1: layout, deploy | Home       | Mobile  | 100  | 100  | 100 | 100 | 0.9 s | 0     | 135 KiB |
| 2026-12-15 | Lesson 1: layout, deploy | Home       | Desktop | 100  | 100  | 100 | 100 | 0.3 s | 0     | 135 KiB |
| 2026-12-15 | Sample complete          | Home       | Mobile  | 100  | 100  | 100 | 100 | 0.9 s | 0     | 169 KiB |
| 2026-12-15 | Sample complete          | Home       | Desktop | 100  | 100  | 100 | 100 | 0.4 s | 0.008 | 161 KiB |
| 2026-12-15 | Sample complete          | Work       | Mobile  | 100  | 100  | 100 | 100 | 0.9 s | 0.024 | 164 KiB |
| 2026-12-15 | Sample complete          | Work       | Desktop | 100  | 100  | 100 | 100 | 0.3 s | 0     | 163 KiB |
| 2026-12-15 | Sample complete          | Case study | Mobile  | 100  | 100  | 100 | 100 | 1.0 s | 0.024 | 179 KiB |
| 2026-12-15 | Sample complete          | Case study | Desktop | 100  | 100  | 100 | 100 | 0.3 s | 0     | 179 KiB |
| 2026-12-15 | Sample complete          | About      | Mobile  | 100  | 100  | 100 | 100 | 1.7 s | 0.023 | 177 KiB |
| 2026-12-15 | Sample complete          | About      | Desktop | 100  | 100  | 100 | 100 | 0.4 s | 0     | 172 KiB |
| 2026-12-15 | About photo priority     | About      | Mobile  | 100  | 100  | 100 | 100 | 1.0 s | 0.023 | 177 KiB |
| 2026-12-15 | About photo priority     | About      | Desktop | 100  | 100  | 100 | 100 | 0.3 s | 0     | 172 KiB |
| 2026-12-15 | Interactive arm (C5)     | Home       | Mobile  | 96   | 100  | 100 | 100 | 1.0 s | 0     | 331 KiB |
| 2026-12-15 | Interactive arm (C5)     | Home       | Desktop | 100  | 100  | 100 | 100 | 0.4 s | 0.003 | 323 KiB |

## Known, accepted warnings

- Cache lifetime: GitHub Pages sets a 10-minute cache that cannot be changed.
  Built CSS and font files have unique names per build, so this only costs
  repeat visitors a re-check, not a re-download of changed files.
- One render-blocking stylesheet: small; Astro can inline it if it ever matters.
- Small layout shift (CLS about 0.02) on most pages, most likely the web fonts
  replacing the fallback font. Well under the 0.1 "good" limit; font preloading
  or matched fallback metrics can remove it later.

## Fixed

- About: the portrait is the largest element on the page but was lazy-loaded.
  Loading it with `priority` (eager, high fetch priority) cut mobile LCP from
  1.7 s to 1.0 s and desktop from 0.4 s to 0.3 s (two runs each, same result).
