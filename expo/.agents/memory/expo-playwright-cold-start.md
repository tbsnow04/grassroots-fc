---
name: Expo Playwright cold starts
description: Distinguish transient first-route timing from app regressions after Metro restarts.
---

A newly restarted Expo workflow may spend roughly 20–30 seconds bundling its first web page. Browser snapshots can time out or capture a blank page before Metro and the app finish hydrating; the same route renders after the bundle warms. Keep a visible loading state while fonts load instead of returning a blank root.

**Why:** the season-review work first showed a cold-start timeout, and a later preview captured white during initial loading; direct browser checks rendered the route after Metro warmed.

**How to apply:** if the first browser test or snapshot fails after restarting Metro, check the Expo status endpoint, allow the initial bundle to finish, then verify the rendered route. Avoid changing global test timeouts when warm runs succeed.
