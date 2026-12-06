# Spatial usability pass

7 December 2026. This is a usability pass on the exploratory 3D room. It is not an approval of roadmap Phase 5, and it does not make 3D the MVP. The product decision is recorded as **proposed** in [ADR-001](decisions/ADR-001-spatial-room-experience.md).

## Files changed

- `docs/decisions/ADR-001-spatial-room-experience.md` (new)
- `docs/PHASE_5_SPATIAL_USABILITY_REPORT.md` (this note)
- `src/space/PlaceSpace.tsx`
- `src/space/Human.tsx`
- `src/space/MovePad.tsx` (new)
- `src/space/webgl.ts` (new)
- `src/pages/Room.tsx`
- `src/pages/Cafe.tsx` (follow-up pass)

The roadmap, requirements, and UX system were not edited. They still specify 2D rooms.

## Implemented improvements

- Direction buttons (forward, back, left, right) sit on the top-left of the scene. Releasing the pointer, cancelling it, or blurring the button stops movement. `touch-action: none` is set on the control so the page does not scroll while it is held. Buttons are at least 47px tall. Keyboard WASD and arrow keys still work.
- Focusing the message box, another button, or a link stops a held walk. Keys typed in the composer are ignored by the walker. Arrow keys do not scroll the page while walking, except when focus is in a field.
- Keys and the direction control are cleared on window blur, when the tab is hidden, and when the scene unmounts. Switching rooms remounts the scene, so the walk starts again at the door.
- `prefers-reduced-motion` stops limb swing and camera glide. The preference is read again if it changes. The person can still walk.
- If WebGL is missing, or the context is lost, the scene is replaced by the existing 2D place illustration and a short explanation. The people list, messages, Help, and Leave stay on the page.
- The canvas is hidden from assistive tech. Who is here is the people list under the scene. Name tags in the view are not the only copy of that information.
- Shadows and the contact-shadow pass were removed. Device pixel ratio is capped at 1.5, and at 1 when reduced motion is on.
- Other members stay seated. Their positions are not synchronised. No scores, voice, video, uploads, or direct messages were added.

## Tests executed and results

`npm run check` was run twice, including after the final layout change. Both passed: `tsc --noEmit`, Vite production build, and `scripts/check-phase0.mjs`. The build warns that the JavaScript bundle is about 1.5 MB before gzip (about 418 KB gzipped), mostly from Three.js.

No SQL suite was re-run. This pass does not change the database. There is no frontend unit test suite.

Checked in the signed-in Lounge at `http://localhost:5173/room/lounge`:

- Arrow down moved the figure from z 2.042 to 2.559. Key up left it at 2.559.
- Focusing the message composer stopped that walk. A further Arrow down dispatched on the composer did not move the figure. The composer then accepted “Just sitting with this for a moment.” The draft was cleared and not sent. The figure stayed at the spawn point during that typing.
- The back button’s press handler moved the figure to the room bound (z 3.15). Releasing it left the figure there.
- With reduced motion emulated, the figure walked left to x -0.482 while the leg rotation stayed at 0.
- Losing the WebGL context removed the canvas and the direction buttons and showed the sentence “This browser can’t show the room view.” The people list, message box, Help, and Leave were still present.
- After reload, Help opened the “Talk to someone now” dialog and Close dismissed it. Leave returned to `/lobby`. Opening The Lounge again restored the canvas, direction buttons, Help, and Leave.
- The people list showed `test3` and `You`. The scene had one extra seated group compared with an empty room.
- Portrait 390×844 and landscape 844×390: the direction buttons did not overlap Help, Leave, or the composer, stayed on screen, and the page did not grow wider than the viewport. Touch action on the control was `none`.

## Follow-up pass: overall experience

Changes:

- `src/pages/Room.tsx`: Block and Report now catch failures. The dialog stays open with a plain message and keeps the report note. Offline attempts are refused before they are sent.
- `src/pages/Room.tsx`: leaving by browser back or any unmount now frees the seat (`leave_room`), not only the Leave button.
- `src/pages/Room.tsx`: when the realtime channel is not `SUBSCRIBED`, the room says live updates are paused and that it still checks every few seconds. Polling already covers the gap.
- `src/pages/Room.tsx` and `src/space/PlaceSpace.tsx`: the 3D scene is lazy-loaded with the 2D illustration as its fallback while it loads.
- `src/pages/Cafe.tsx`: “Talk with the host” sets loading in the same update, so the “host has not spoken” line does not flash first.
- `src/pages/Cafe.tsx`: the suggested place link appears only when the lobby reports that room as open. A closed Garden no longer appears as a dead end.

Checks run:

- `npm run check` passed (typecheck, production build, phase 0 secret scan).
- Main JavaScript chunk about 549 KB, down from about 1.5 MB. Scene chunk about 957 KB.
- In the signed-in browser: entering the Lounge from the lobby showed the scene, direction buttons, Help, and Leave. Browser back released the seat (the lobby count returned to the baseline). Clicking Leave later returned to the lobby, with `leave_room` answering 204. One earlier Leave click did not navigate in my check. I could not reproduce it on retry and did not find a cause.
- “Talk with the host” was clicked with a MutationObserver attached. No empty-state text appeared during the transition.

Not run:

- Block and Report failure paths were not exercised in the browser. They need a second member in the room to select.
- The “live updates paused” notice was not triggered by a real socket drop.

## Known limitations

- Other people’s walking is not shared. They remain seated. That is intentional until a separate architecture decision.
- Collision is a radius around the middle of the room plus a square bound. Furniture at the edges does not block the figure.
- The person is a simple jointed model. Reduced motion holds a standing pose; it does not remove the 3D view.
- The scene still renders continuously. Reduced motion only removes the glide and the limb cycle.
- In a short landscape window the sticky composer can cover the lower part of the picture. The direction buttons were placed at the top of the scene so they stay clear of it.
- The direction control is four buttons, not an analog stick. Only one button is held at a time. Keyboard and buttons can be combined.
- The 3D scene is a separate chunk of about 957 KB (257 KB gzipped). It loads only after a member enters a place. The main chunk was about 549 KB after the follow-up pass below; it was about 1.5 MB before.
- A second member was already in the Lounge. This pass did not drive that member’s client.

## Remaining accessibility issues

- The 3D picture itself is not an accessible interface. The people list, composer, Help, and Leave are the usable path, and the canvas is `aria-hidden`.
- Walking is not announced to a screen reader.
- Contrast inside the 3D view was not measured. The buttons and the rest of the room use the existing focus outline and colours.
- The narrowest control, Walk left, was 50×47 px in the phone check. That clears 44 px, with little extra room.
- When WebGL fails there is nothing to walk. That is deliberate: the 2D illustration and the text room remain.

## Ready for further development?

The prototype is stable enough to keep exploring. It is not ready to become the approved room, and this pass does not authorise multiplayer movement. Approval still requires the conditions in ADR-001, including a product-owner decision and a separate safety note.
