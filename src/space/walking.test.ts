import { BoxGeometry, Group, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { furnitureFootprints, walk } from "./walking";

function box(x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new Mesh(new BoxGeometry(w, h, d));
  mesh.position.set(x, y, z);
  return mesh;
}

describe("walking through a furnished room", () => {
  it("allows travel down a path and under a light without an invisible center obstacle", () => {
    const garden = new Group().add(box(0, 0.01, 0, 1, 0.02, 4), box(0, 2.2, 0, 0.3, 0.3, 0.3));
    const solids = furnitureFootprints(garden);
    expect(solids).toEqual([]);
    expect(walk(0, 0, 0, -1, 0.05, solids).z).toBeLessThan(0);
  });

  it("honours furniture transforms, avatar clearance and sliding along a blocked axis", () => {
    const bench = new Group().add(box(0, 0.3, 0, 2, 0.2, 0.5));
    bench.position.set(1, 0, 2);
    bench.rotation.y = Math.PI / 2;
    const solids = furnitureFootprints(bench);
    let p = { x: 0.52, z: 2 };
    for (let i = 0; i < 10; i++) p = walk(p.x, p.z, 1, -1, 0.05, solids);
    expect(p.x).toBe(0.52);
    expect(p.z).toBeLessThan(1.5);
  });

  it("keeps diagonal and straight movement at the same speed and caps a long frame", () => {
    const diagonal = walk(0, 0, 1, 1, 60, []);
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(walk(0, 0, 1, 0, 0.05, []).x);
    expect(walk(0, 0, 0, 0, 1, [])).toEqual({ x: 0, z: 0 });
  });

  it("keeps the player inside the room's edge", () => {
    let p = { x: 0, z: 0 };
    for (let i = 0; i < 1000; i++) p = walk(p.x, p.z, -1, 1, 0.05, []);
    expect(p).toEqual({ x: -3.75, z: 3.75 });
  });
});
