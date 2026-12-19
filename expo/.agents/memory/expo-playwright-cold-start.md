---
name: Expo Playwright cold starts
description: Distinguish transient first-route timing from app regressions after Metro restarts.
---

A newly restarted Expo workflow may spend roughly 20 seconds bundling its first web page. The first Playwright test can reach its timeout before the route hydrates, then pass immediately after the bundle warms.

**Why:** the season-review work produced one cold-start timeout in the first club-creation test; the isolated rerun and the complete mobile suite both passed without code changes.

**How to apply:** if the first browser test fails only after restarting Metro, check the workflow is serving and rerun that test once before changing app code or increasing test timeouts globally.
