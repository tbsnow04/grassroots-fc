---
name: React Native Web gesture handlers
description: Why PanResponder interactions can fail when attached directly to Pressable in the Expo web preview.
---

Attach React Native Web PanResponder handlers to a plain `View`, not directly to `Pressable`. If the same area needs a tap action, handle a tap in the responder release path or provide a separate accessible control.

**Why:** Browser touch and mouse events reached ground markers, but drags did not update while PanResponder was attached to Pressable. React Native Web's Pressable composes its own responder handlers after the other props, overriding the supplied start responder. A View responder host fixed both ground-marker dragging and stadium-style swiping.

**How to apply:** When a gesture works on native but not in the Expo web preview, inspect the actual React Native Web responder merge order before changing gesture thresholds. Put gesture ownership on a View and keep tap/accessibility behavior explicit.
