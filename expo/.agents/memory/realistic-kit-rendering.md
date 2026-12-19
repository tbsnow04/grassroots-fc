---
name: Realistic kit rendering
description: Visual verification and native fallback expectations for Grassroots FC kits.
---

Use iPhone Safari/WebKit as the visual reference when Replit's iOS preview is unavailable. Keep the previous SVG kit renderer as an automatic fallback on iOS and Android when Skia fails to initialize or draw.

**Why:** The user confirmed that the kit renderer looks correct in iPhone Safari and that the Replit iOS preview is unavailable, while still requiring a safe path if they later test the native app.

**How to apply:** Verify the kit designer and final club card in a phone-sized web preview. Keep native fallback behavior in place; do not claim physical-device verification unless a device preview was actually available.
