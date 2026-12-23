---
name: Expo web preview routing
description: Nested Expo Router exports served through the Grassroots FC web artifact.
---

Use Expo Router's static web output for the nested `/grassroots-fc-web/game/` preview. In this setup, a successful single-bundle export still rendered blank and threw “No routes found”; static output emitted route files and rendered correctly through Vite. Keep the source project's generated `.expo` directory in temporary export copies, create those copies inside the workspace, and run `expo export --clear`. A bundle can succeed while the route manifest is empty, so fail the build if `index.html` is missing.

**Why:** the web artifact serves the Expo app beneath a nested Vite path. Metro can reuse stale route metadata or lose workspace context in a `/tmp` copy, producing a successful JS bundle with no static route pages.

**How to apply:** preserve `.expo`, run the static export from a workspace-local temporary project with the Metro cache cleared, assert the root `index.html` exists, and confirm the page in a browser; bundle success alone is insufficient.
