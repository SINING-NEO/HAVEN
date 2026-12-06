import { Box3, Mesh, type Object3D } from "three";

type Footprint = { left: number; right: number; back: number; front: number };
const RADIUS = 0.21;
const LIMIT = 3.75;

// Use the furnished scene itself: a changed sofa, bench or tree gets a matching
// footprint. Walk on rugs/paths and under lights, not through the furniture.
export function furnitureFootprints(furniture: Object3D): Footprint[] {
  const footprints: Footprint[] = [];
  furniture.updateWorldMatrix(true, true);
  furniture.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const geometry = object.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const bounds = new Box3().copy(geometry.boundingBox!).applyMatrix4(object.matrixWorld);
    if (bounds.max.y < 0.05 || bounds.min.y > 1.55) return;
    footprints.push({
      left: bounds.min.x - RADIUS, right: bounds.max.x + RADIUS,
      back: bounds.min.z - RADIUS, front: bounds.max.z + RADIUS,
    });
  });
  return footprints;
}

// Resolve one axis at a time so walking diagonally into a desk slides along it.
export function walk(x: number, z: number, dx: number, dz: number, dt: number, solids: Footprint[]) {
  const length = Math.hypot(dx, dz);
  if (!length) return { x, z };
  const step = (1.7 * Math.min(dt, 0.05)) / length;
  const clamp = (n: number) => Math.max(-LIMIT, Math.min(LIMIT, n));
  const blocked = (a: number, b: number) =>
    solids.some((s) => a > s.left && a < s.right && b > s.back && b < s.front);
  const nextX = clamp(x + dx * step);
  if (!blocked(nextX, z)) x = nextX;
  const nextZ = clamp(z + dz * step);
  if (!blocked(x, nextZ)) z = nextZ;
  return { x, z };
}
