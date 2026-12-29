import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Group, type PointLight } from "three";

type Spot = [number, number, number];
const seconds = () => performance.now() / 1000;

export function Blob({ at, r }: { at: [number, number]; r: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[at[0], 0.022, at[1]]}>
      <circleGeometry args={[r, 18]} />
      <meshBasicMaterial color="#241812" transparent opacity={0.24} depthWrite={false} />
    </mesh>
  );
}

function Box({ at, size, color }: { at: Spot; size: Spot; color: string }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function Ball({ at, r, color }: { at: Spot; r: number; color: string }) {
  return (
    <mesh position={at}>
      <icosahedronGeometry args={[r, 1]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

// Café tiles, study planks and a woven lounge rug, painted once on a small canvas.
function Floor({ slug }: { slug: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const c = canvas.getContext("2d");
    if (!c) return null;
    const fill = (color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
    if (slug === "cafe") {
      fill("#D9BC94", 0, 0, 128, 128);
      for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128], [64, 64]]) {
        c.fillStyle = x === 64 ? "#AFAF92" : "#CDA07C";
        c.beginPath(); c.arc(x, y, 30, 0, Math.PI * 2); c.fill();
        fill("#E3CBA4", x - 9, y - 9, 18, 18);
      }
      fill("#A98B66", 0, 0, 128, 3); fill("#A98B66", 0, 0, 3, 128);
    } else if (slug === "study") {
      ["#A9825C", "#B89169", "#9F7955", "#B08962"].forEach((color, i) => {
        fill(color, i * 32, 0, 32, 128);
        fill("#7E5E42", i * 32, 0, 2, 128);
        fill("#7E5E42", i * 32, (i * 47) % 128, 32, 2);
      });
    } else {
      fill("#8C6F72", 0, 0, 128, 128);
      for (let i = 0; i < 128; i += 16) { fill("#A98A84", i, 0, 6, 128); fill("rgba(243,227,208,.45)", 0, i, 128, 4); }
    }
    const map = new CanvasTexture(canvas);
    map.wrapS = map.wrapT = RepeatWrapping;
    map.colorSpace = SRGBColorSpace;
    const repeat = slug === "cafe" ? 8 : slug === "study" ? 5 : 4;
    map.repeat.set(repeat, repeat);
    return map;
  }, [slug]);
  useEffect(() => () => texture?.dispose(), [texture]);
  const size: [number, number] = slug === "lounge" ? [6.4, 4.4] : [8.9, 8.9];
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
      <planeGeometry args={size} />
      <meshStandardMaterial map={texture} roughness={0.95} />
    </mesh>
  );
}

// Moves its children on each frame; with reduced motion they stay still.
function Mover({ calm, move, children }: { calm: boolean; move: (group: Group, time: number) => void; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => { if (!calm && ref.current) move(ref.current, seconds()); });
  return <group ref={ref}>{children}</group>;
}

function Steam({ at, calm }: { at: Spot; calm: boolean }) {
  return (
    <group position={at}>
      {[0, 1, 2].map((i) => (
        <Mover key={i} calm={calm} move={(g, t) => { const p = (t * 0.45 + i / 3) % 1; g.position.set(Math.sin(p * 6) * 0.05, p * 0.45, 0); g.scale.setScalar(1 - p * 0.6); }}>
          <mesh position={[0, i * 0.12, 0]}>
            <sphereGeometry args={[0.055, 8, 6]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.5} depthWrite={false} />
          </mesh>
        </Mover>
      ))}
    </group>
  );
}

function Fire({ calm }: { calm: boolean }) {
  const light = useRef<PointLight>(null);
  useFrame(() => {
    if (!calm && light.current) light.current.intensity = 2.5 + Math.sin(seconds() * 7) * 0.5 + Math.sin(seconds() * 13) * 0.3;
  });
  return <pointLight ref={light} position={[0, 0.8, 0]} intensity={2.5} distance={4} color="#FF8A35" />;
}

export function Ambience({ slug, calm, seats }: { slug: string; calm: boolean; seats: [number, number][] }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (calm) return;
    const timer = window.setInterval(() => { if (!document.hidden) invalidate(); }, 50);
    return () => window.clearInterval(timer);
  }, [calm, invalidate]);
  const indoor = slug === "cafe" || slug === "lounge" || slug === "study";
  return (
    <group>
      {/* Only where a seat is actually drawn. */}
      {slug !== "garden" && slug !== "lounge" && seats.map(([x, z]) => <Blob key={`${x},${z}`} at={[x, z]} r={0.36} />)}
      {indoor ? (
        <>
          <Floor slug={slug} />
          {/* Shelf and hanging plants along the back wall. */}
          <Box at={[-2.75, 1.5, -3.85]} size={[1.3, 0.08, 0.25]} color="#7A5438" />
          {["#B9655A", "#E7C36A", "#6F8574", "#F3E3D0", "#536483"].map((color, i) => <Box key={color} at={[-3.2 + i * 0.22, 1.72, -3.84]} size={[0.14, 0.34 - (i % 2) * 0.1, 0.18]} color={color} />)}
          {[-3.65, 3.65].map((x, side) => (
            <Mover key={x} calm={calm} move={(g, t) => { g.position.x = Math.sin(t + side * 2) * 0.03; }}>
              <Box at={[x, 2.45, -3.7]} size={[0.02, 0.5, 0.02]} color="#5C4632" />
              <Box at={[x, 2.15, -3.7]} size={[0.34, 0.2, 0.3]} color="#B87953" />
              <Ball at={[x, 2.3, -3.65]} r={0.24} color="#4A7656" />
              <Ball at={[x + 0.17, 2.06, -3.55]} r={0.12} color="#6E9A68" />
            </Mover>
          ))}
          {/* A rug and side table frame each side seating group. */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[side * 2.25, 0.012, 0.5]} scale={[0.8, 1.25, 1]}>
                <circleGeometry args={[1, 20]} />
                <meshStandardMaterial color={slug === "study" ? "#587F79" : slug === "cafe" ? "#C98F6B" : "#6C7391"} transparent opacity={0.75} depthWrite={false} />
              </mesh>
              <Blob at={[side * 3.25, 0.55]} r={0.4} />
              <Box at={[side * 3.25, 0.22, 0.55]} size={[0.1, 0.44, 0.1]} color="#6E5346" />
              <Box at={[side * 3.25, 0.46, 0.55]} size={[0.55, 0.07, 0.55]} color="#9A6E4B" />
              <Box at={[side * 3.25, 0.6, 0.55]} size={[0.17, 0.2, 0.17]} color="#F4EEDC" />
            </group>
          ))}
        </>
      ) : null}
      {slug === "cafe" ? <Steam at={[-0.65, 1.5, -3.05]} calm={calm} /> : null}
      {slug === "campfire" ? <><Fire calm={calm} /><Steam at={[2.75, 0.8, 0.5]} calm={calm} /></> : null}
      {slug === "lounge" ? (
        <Mover calm={calm} move={(g, t) => { g.position.y = -((t * 0.5) % 0.22); }}>
          {Array.from({ length: 12 }, (_, i) => <Box key={i} at={[-0.9 + (i % 6) * 0.35, 1.65 + Math.floor(i / 6) * 0.4, -3.87]} size={[0.025, 0.16, 0.01]} color="#E6F1FF" />)}
        </Mover>
      ) : null}
      {slug === "garden" ? (
        <>
          {Array.from({ length: 15 }, (_, i) => <Box key={i} at={[-4.2 + i * 0.6, 0.35, -4.35]} size={[0.14, 0.7, 0.08]} color="#C9A97C" />)}
          <Box at={[0, 0.5, -4.3]} size={[8.6, 0.1, 0.06]} color="#B8955F" />
          {([[-3.55, -3.2], [3.7, 0.2], [-3.6, 3.1]] as const).map(([x, z], n) => (
            <Mover key={n} calm={calm} move={(g, t) => { g.position.x = Math.sin(t * 1.3 + n) * 0.06; }}>
              <Ball at={[x, 0.75, z]} r={0.2} color="#8DB57A" />
            </Mover>
          ))}
        </>
      ) : null}
    </group>
  );
}
