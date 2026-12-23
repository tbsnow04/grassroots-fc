---
name: Badge emblem identifiers
description: Identifier and compatibility rules for the bundled crest-emblem pack.
---

New raster badge emblems use `emblem-<filename>` identifiers. Keep the older raw game-icon identifiers valid and render them with their original SVG artwork; show only the prefixed raster set in the new picker.

**Why:** Several archive filenames, including `castle`, `fox` and `anchor`, already exist as legacy symbol IDs. A namespace prefix prevents collisions and lets old saves retain their original artwork.

**How to apply:** Preserve the prefix in new saves and picker options. Validate and render both the prefixed raster IDs and the legacy IDs.
