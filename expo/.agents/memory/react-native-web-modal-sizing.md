---
name: React Native Web modal sizing
description: Full-screen and sheet modal sizing in the Grassroots Expo web preview
---

For full-screen web views, do not rely on a React Native Web `Modal` child with only `flex: 1` to fill the viewport. Render the web view as an absolute-fill sibling overlay; keep native views in a full-screen `Modal`. For bottom sheets, explicitly fill the modal overlay and disable the web slide transition when another screen opens immediately after closing the sheet.

**Why:** the web modal wrapper did not give its flex child a reliable viewport height, leaving the profile and contract views partially positioned and briefly overlapping the closing sheet.

**How to apply:** verify modal geometry at 390×664 and inspect screenshots after opening one screen directly from another sheet.
