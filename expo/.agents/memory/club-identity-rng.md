---
name: Club identity RNG isolation
description: Seeded cosmetic club names, kits, and badges must not change career simulation randomness.
---

Generate each club's identity from a deterministic seed derived from the world seed and club ID, not the career's gameplay RNG stream.

**Why:** changing cosmetic identity generation otherwise shifts match, transfer, and finance outcomes in seeded regression runs.

**How to apply:** when generating or migrating club identity data, preserve stable results for the same world seed while keeping simulation RNG state unchanged.
