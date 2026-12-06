# ADR-001: Spatial room experience

**Status:** Proposed. Pending product-owner approval. This record does not change the approved roadmap.
**Date:** 7 December 2026
**Related:** [MVP_ROADMAP.md](../MVP_ROADMAP.md) decision 2, [UX_DESIGN_SYSTEM.md](../UX_DESIGN_SYSTEM.md) section 11, [PRODUCT_REQUIREMENTS.md](../PRODUCT_REQUIREMENTS.md) HAV-REQ-026

## Previous decision

The approved MVP is mobile-first and 2D. Places are illustrated cards and a text room. Three.js and React Three Fiber are not on the MVP path. Proximity chat, 3D movement, and member-created spaces are listed as won’t-do for the MVP. A later spatial prototype, if any, still has to pass the same Help, Leave, contrast, and moderation tests, and it needs its own safety review.

## What exists now

An exploratory walkable view was added in `src/space/`. After a member joins a room, a React Three Fiber scene shows that place. Arrow keys, WASD, and on-screen direction buttons move the member’s own figure. Other people from the live presence list are seated. Their positions are not synchronised. Text chat, the people list, Help, and Leave stay outside the scene. Scores are not shown.

This is a prototype beside the approved 2D rooms. It is not the approved product direction.

## Benefits

- A shared room can be glanced at without reading every message.
- Each place can look different without inventing a second social system.
- The text room, age separation, and moderation path can stay as they are while the view is tried.

## Trade-offs

- WebGL fails on some phones and locked-down browsers. The 2D illustration and the people list have to carry the visit when it does.
- A moving camera and an animated figure fight reduced-motion preferences unless those motions are stopped.
- Touch users cannot rely on a keyboard. On-screen controls take space that Help, Leave, and the composer still need.
- A 3D client costs more to maintain than an SVG illustration, and it is harder to review for contrast and focus.
- Walking can be mistaken for a game. HAVEN does not reward movement, rank people, or treat an avatar as a mood.
- Other people’s real movement is not shared. Showing them seated is honest. Pretending they walk with the local member would be a false multiplayer claim.

## What must be true before 3D is the approved MVP direction

- The product owner accepts this ADR and updates the roadmap, the requirements won’t-do list, and the UX system in the same change.
- Help, Leave, the composer, and the people list remain usable with the scene hidden.
- A phone-sized browser can enter, walk, send a message, open Help, and leave without the controls covering those actions.
- Reduced motion keeps the scene still, and a missing WebGL context falls back to the 2D place illustration.
- No score, streak, or disclosure prompt is attached to walking.
- A separate safety note covers what staff can see, what is stored, and that age cohorts still cannot share a room.
- Moderated text rooms have already been tried. The roadmap treats a spatial prototype as a later question, not as a substitute for that learning.
