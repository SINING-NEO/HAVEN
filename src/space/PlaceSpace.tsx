import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrthographicCamera, Vector3, type Group } from "three";
import { avatarTones } from "../components/Avatar";
import { PlaceArt } from "../components/PlaceArt";
import type { Presence } from "../lib/types";
import { Ambience, Blob } from "./Ambience";
import { Human, type Motion } from "./Human";
import { MovePad, type Stick } from "./MovePad";
import { webglAvailable } from "./webgl";
import { furnitureFootprints, walk } from "./walking";

type Seat = [number, number];

const SEATS: Seat[] = [
  [-1.7, -0.15],
  [1.7, -0.15],
  [-1.15, 1.35],
  [1.15, 1.35],
  [0, -1.7],
  [-2.2, 1.15],
  [2.2, 1.15],
  [0, 1.85],
  [-2.7, -1.35],
];

const ROOM: Record<string, { wall: string; floor: string; trim: string; sky: string }> = {
  cafe: { wall: "#F4E7D8", floor: "#C6A07A", trim: "#8C5A38", sky: "#E7DDD2" },
  garden: { wall: "#E4F0E6", floor: "#8E9A62", trim: "#3F6B58", sky: "#D5E6D4" },
  lounge: { wall: "#4F5F7E", floor: "#8F7B68", trim: "#2F3B56", sky: "#39465F" },
  study: { wall: "#E6E4DE", floor: "#B89A78", trim: "#3E5C57", sky: "#E6E1D8" },
  campfire: { wall: "#3A332E", floor: "#756A55", trim: "#B85C38", sky: "#34486E" },
};

function tone(key: string) {
  return avatarTones[key] ?? "#5C534C";
}

function dampAngle(current: number, target: number, lambda: number, dt: number) {
  let delta = target - current;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return current + delta * (1 - Math.exp(-lambda * dt));
}

function Block({
  position,
  size,
  color,
  rotation,
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  rotation?: [number, number, number];
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.82} />
    </mesh>
  );
}

function Shell({ slug }: { slug: string }) {
  const room = ROOM[slug] ?? ROOM.lounge;
  const open = slug === "garden" || slug === "campfire";
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[9, 9]} />
        <meshStandardMaterial color={room.floor} roughness={0.9} />
      </mesh>
      {open ? null : (
        <>
          <Block position={[0, 1.45, -4.05]} size={[8.3, 2.9, 0.12]} color={room.wall} />
          <Block position={[-4.05, 0.32, 0]} size={[0.12, 0.64, 8.3]} color={room.wall} />
          <Block position={[4.05, 0.32, 0]} size={[0.12, 0.64, 8.3]} color={room.wall} />
          <Block position={[0, 0.08, -3.95]} size={[8.1, 0.12, 0.06]} color={room.trim} />
          <Block position={[-1.15, 1.7, -3.98]} size={[0.06, 1.25, 0.08]} color={room.trim} />
          <Block position={[1.15, 1.7, -3.98]} size={[0.06, 1.25, 0.08]} color={room.trim} />
          <Block position={[0, 2.28, -3.98]} size={[2.3, 0.06, 0.08]} color={room.trim} />
          <mesh position={[0, 1.7, -3.96]}>
            <planeGeometry args={[2.15, 1.1]} />
            <meshStandardMaterial color="#D5E3EC" emissive="#F8F4EC" emissiveIntensity={0.35} />
          </mesh>
        </>
      )}
    </group>
  );
}

function LoungeSet() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.1]} receiveShadow>
        <circleGeometry args={[2.15, 40]} />
        <meshStandardMaterial color="#8E97AE" roughness={1} />
      </mesh>
      <Block position={[-1.7, 0.24, -0.15]} size={[0.7, 0.48, 1.3]} color="#818CA7" />
      <Block position={[-2.02, 0.58, -0.15]} size={[0.16, 0.52, 1.3]} color="#5C6B8A" />
      <Block position={[1.7, 0.24, -0.15]} size={[0.7, 0.48, 1.3]} color="#818CA7" />
      <Block position={[2.02, 0.58, -0.15]} size={[0.16, 0.52, 1.3]} color="#5C6B8A" />
      <mesh position={[0, 0.28, 0.15]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.08, 24]} />
        <meshStandardMaterial color="#8A6232" roughness={0.55} />
      </mesh>
      <mesh position={[-3.15, 0.7, -2.4]}>
        <cylinderGeometry args={[0.04, 0.05, 1.4, 8]} />
        <meshStandardMaterial color="#5C534C" />
      </mesh>
      <mesh position={[-3.15, 1.45, -2.4]}>
        <coneGeometry args={[0.22, 0.28, 12]} />
        <meshStandardMaterial color="#F6E7C1" emissive="#E7C98A" emissiveIntensity={0.4} />
      </mesh>
      <pointLight position={[-3.15, 1.3, -2.4]} intensity={2.2} distance={5} color="#F3D7A2" />
    </group>
  );
}

function GardenSet() {
  return (
    <group>
      {[
        [-2.6, -2.2],
        [2.5, -1.6],
        [-2.2, 2.2],
        [2.7, 2.1],
      ].map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 0.9, 8]} />
            <meshStandardMaterial color="#6B4A32" />
          </mesh>
          <mesh position={[0, 1.15, 0]}>
            <sphereGeometry args={[0.55, 16, 12]} />
            <meshStandardMaterial color="#3F6B58" />
          </mesh>
        </group>
      ))}
      <Block position={[0, 0.28, -1.5]} size={[1.4, 0.12, 0.42]} color="#64866B" />
      <Block position={[-0.6, 0.16, -1.5]} size={[0.08, 0.32, 0.36]} color="#6B4A32" />
      <Block position={[0.6, 0.16, -1.5]} size={[0.08, 0.32, 0.36]} color="#6B4A32" />
    </group>
  );
}

function StudySet() {
  return (
    <group>
      <Block position={[0, 0.5, -3.15]} size={[2.6, 0.08, 0.7]} color="#8A6232" />
      <Block position={[-1.15, 0.26, -3.15]} size={[0.08, 0.5, 0.6]} color="#5C4632" />
      <Block position={[1.15, 0.26, -3.15]} size={[0.08, 0.5, 0.6]} color="#5C4632" />
      <Block position={[3.15, 1.15, -1]} size={[0.28, 1.7, 1.4]} color="#3E5C57" />
      <Block position={[2.95, 1.55, -1.2]} size={[0.08, 0.18, 0.4]} color="#F6F1E8" />
      <Block position={[2.95, 1.25, -0.7]} size={[0.08, 0.22, 0.5]} color="#C4784A" />
      <mesh position={[-0.4, 0.72, -2.85]}>
        <cylinderGeometry args={[0.08, 0.1, 0.16, 10]} />
        <meshStandardMaterial color="#1E3A5F" />
      </mesh>
      <pointLight position={[-0.4, 0.9, -2.7]} intensity={1.4} distance={3.5} color="#F6E7C1" />
    </group>
  );
}

function CampfireSet() {
  return (
    <group>
      {Array.from({ length: 8 }, (_, index) => {
        const angle = (index / 8) * Math.PI * 2;
        return (
          <mesh
            key={angle}
            position={[Math.cos(angle) * 1.15, 0.08, Math.sin(angle) * 1.15]}
            rotation={[0, -angle, Math.PI / 2]}
          >
            <capsuleGeometry args={[0.08, 0.45, 4, 8]} />
            <meshStandardMaterial color="#6B5140" />
          </mesh>
        );
      })}
      <mesh position={[0, 0.22, 0]}>
        <coneGeometry args={[0.22, 0.4, 8]} />
        <meshStandardMaterial color="#F0C14A" emissive="#B85C38" emissiveIntensity={0.8} />
      </mesh>
      <pointLight position={[0, 0.6, 0]} intensity={8} distance={6} color="#E7A15A" />
    </group>
  );
}

// Scenery sits outside the furniture group, so walking and collision are unchanged.
function Cyl({ at, args, color, glow }: { at: [number, number, number]; args: [number, number, number, number]; color: string; glow?: boolean }) {
  return (
    <mesh position={at}>
      <cylinderGeometry args={args} />
      <meshStandardMaterial color={color} flatShading emissive={glow ? color : "#000000"} emissiveIntensity={glow ? 0.7 : 0} />
    </mesh>
  );
}

function Patch({ at, r, color }: { at: [number, number, number]; r: number; color: string }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={at}>
      <circleGeometry args={[r, 9]} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  );
}

function CampfireScenery() {
  return (
    <group>
      {/* Cool outer ground and uneven patches break up the square floor edge. */}
      <Patch at={[0, -0.02, 0]} r={6.1} color="#34483F" />
      {[[-4.4, -2.6, 1.1], [-4.5, 0.3, 0.9], [-4.2, 3.3, 1.3], [4.4, -2.9, 1.2], [4.5, 0.2, 0.9], [4.1, 3.5, 1.3], [-2.4, 4.5, 1], [2.5, 4.4, 1.1], [-1.5, -4.4, 1], [2.2, -4.5, 1]].map(([x, z, r], i) => (
        <Patch key={i} at={[x, 0.002 + i * 0.0002, z]} r={r} color={i % 2 ? "#3F4F40" : "#465343"} />
      ))}
      {[[-3.9, -1.9, 0.26], [-3.6, 3.7, 0.34], [-3.1, 4.1, 0.18], [3.8, 2.9, 0.3], [4.1, -2.1, 0.22], [2.4, 4.2, 0.2], [-4.2, 0.9, 0.17]].map(([x, z, r], i) => (
        <mesh key={i} position={[x, r * 0.5, z]} rotation={[0, i, 0]} scale={[1.3, 0.75, 1]}>
          <dodecahedronGeometry args={[r, 0]} />
          <meshStandardMaterial color="#7D8794" flatShading />
        </mesh>
      ))}
      {/* Irregular stepping stones from the entrance to the circle. */}
      {[[0.08, 4.15, 0.4], [-0.15, 3.45, 0.34], [0.14, 2.8, 0.43], [-0.08, 2.1, 0.33], [0.06, 1.5, 0.37]].map(([x, z, r], i) => (
        <mesh key={i} position={[x, 0.012, z]} rotation={[0, i * 1.3, 0]} scale={[1.25, 1, 0.8]}>
          <cylinderGeometry args={[r, r, 0.025, 5 + (i % 3)]} />
          <meshStandardMaterial color={i % 2 ? "#C4B7A0" : "#D8C9AA"} flatShading />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <ringGeometry args={[1.35, 2.15, 12]} />
        <meshStandardMaterial color="#A8916F" />
      </mesh>
      {SEATS.map(([x, z]) => <Cyl key={`${x},${z}`} at={[x, 0.22, z]} args={[0.25, 0.28, 0.44, 7]} color="#B98A60" />)}
      {[[1, "#9C6B66"], [5, "#6F8574"]].map(([seat, color]) => (
        <mesh key={color} position={[SEATS[Number(seat)][0], 0.475, SEATS[Number(seat)][1]]} scale={[1, 0.3, 1]}>
          <sphereGeometry args={[0.29, 8, 6]} />
          <meshStandardMaterial color={String(color)} flatShading />
        </mesh>
      ))}
      {/* Side table with a cream enamel mug and its blue rim. */}
      <group position={[2.75, 0, 0.5]}>
        <Cyl at={[0, 0.17, 0]} args={[0.08, 0.14, 0.34, 6]} color="#6E5346" />
        <Cyl at={[0, 0.37, 0]} args={[0.42, 0.42, 0.07, 8]} color="#9A6E4B" />
        <Cyl at={[0, 0.54, 0]} args={[0.15, 0.13, 0.27, 10]} color="#F4EEDC" />
        <Cyl at={[0, 0.69, 0]} args={[0.165, 0.165, 0.04, 10]} color="#2F5578" />
        <mesh position={[0.17, 0.55, 0]}>
          <torusGeometry args={[0.085, 0.028, 6, 10]} />
          <meshStandardMaterial color="#F4EEDC" />
        </mesh>
      </group>
      {[[-4.1, -3.6], [-3.1, -4.3], [-2, -3.9], [-0.8, -4.4], [0.7, -4.1], [1.9, -4.4], [3, -3.8], [4.1, -4.2], [-4.4, -1.4], [4.4, -1.1], [-4.4, 1.4], [4.4, 1.7], [-5, -2.7], [5.1, -2.4], [-4.8, 2.9], [4.9, 3.2], [-2.7, -5], [2.4, -5.1]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]} scale={0.85 + (i % 3) * 0.18}>
          <Cyl at={[0, 0.75, 0]} args={[0, 0.58, 1.1, 6]} color={i % 2 ? "#1C3340" : "#274550"} />
          <Cyl at={[0, 1.35, 0]} args={[0, 0.42, 0.9, 6]} color={i % 2 ? "#1C3340" : "#274550"} />
        </group>
      ))}
      {/* The lobby postcard's amber lantern, beside the entrance. */}
      <group position={[-1, 0, 3.1]}>
        <Cyl at={[0, 0.04, 0]} args={[0.19, 0.19, 0.08, 8]} color="#6E5346" />
        <Cyl at={[0, 0.28, 0]} args={[0.14, 0.14, 0.4, 8]} color="#E8A33D" glow />
        <Cyl at={[0, 0.52, 0]} args={[0.08, 0.18, 0.1, 8]} color="#6E5346" />
        <mesh position={[0, 0.56, 0]}>
          <torusGeometry args={[0.13, 0.022, 6, 12, Math.PI]} />
          <meshStandardMaterial color="#6E5346" />
        </mesh>
        <pointLight position={[0, 0.5, 0]} intensity={2} distance={2.5} color="#FFC15E" />
      </group>
      <pointLight position={[0, 1.4, 0]} intensity={7} distance={7} color="#FF9D4D" />
    </group>
  );
}

function CafeSet() {
  return (
    <group>
      <Block position={[0, 0.55, -3.2]} size={[3.4, 0.9, 0.55]} color="#C4784A" />
      <Block position={[0, 1.02, -3.15]} size={[3.5, 0.08, 0.62]} color="#F6F1E8" />
      {[-0.8, 0.8].map((x) => (
        <group key={x} position={[x, 0, -2.35]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.7, 8]} />
            <meshStandardMaterial color="#5C4632" />
          </mesh>
          <mesh position={[0, 0.82, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 0.06, 12]} />
            <meshStandardMaterial color="#8A6232" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.35, -1.2]}>
        <sphereGeometry args={[0.16, 16, 12]} />
        <meshStandardMaterial color="#F6E7C1" emissive="#E7C98A" emissiveIntensity={0.55} />
      </mesh>
      <mesh position={[0.9, 1.08, -2.9]}>
        <cylinderGeometry args={[0.05, 0.04, 0.08, 10]} />
        <meshStandardMaterial color="#FFFCF7" />
      </mesh>
      <pointLight position={[0, 2.1, -1.2]} intensity={3} distance={5} color="#F3D7A2" />
    </group>
  );
}

function Furnishings({ slug }: { slug: string }) {
  if (slug === "garden") return <GardenSet />;
  if (slug === "study") return <StudySet />;
  if (slug === "campfire") return <CampfireSet />;
  if (slug === "cafe") return <CafeSet />;
  return <LoungeSet />;
}

type Spot = [number, number, number];

// Per-room props. Like the Campfire scenery, they stay outside the collision group.
function RoomDetails({ slug }: { slug: string }) {
  // The garden bench and lounge sofas already cover some seat positions.
  const stools = SEATS.filter(([x, z]) => (slug === "garden" ? !(x === 0 && z < 0) : Math.abs(x) !== 1.7))
    .map(([x, z]) => <Cyl key={`${x},${z}`} at={[x, 0.22, z]} args={[0.26, 0.23, 0.44, 10]} color={slug === "garden" ? "#B08B5E" : "#7D6A91"} />);
  if (slug === "cafe") return (
    <group>
      {SEATS.map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, 0, z]}>
          <Cyl at={[0, 0.21, 0]} args={[0.27, 0.22, 0.42, 10]} color="#B8864F" />
          <Cyl at={[0, 0.44, 0]} args={[0.29, 0.29, 0.04, 10]} color="#E0BC80" />
          <mesh position={[0, 0.63, 0]} rotation={[0, Math.atan2(x, z), 0]}>
            <cylinderGeometry args={[0.3, 0.28, 0.34, 8, 1, true, -1.1, 2.2]} />
            <meshStandardMaterial color="#A9733F" side={2} wireframe />
          </mesh>
        </group>
      ))}
      <pointLight position={[-0.65, 1.85, -2.7]} intensity={2.5} distance={1.8} color="#FFC67A" />
      {/* Singapore neighbourhood view: HDB blocks, shophouse roofs and a rain tree. */}
      <Block position={[0, 1.7, -3.93]} size={[2.15, 1.1, 0.02]} color="#A9D3E3" />
      {([[-0.72, 1.7, 0.46, 0.9, "#F2E3C6"], [-0.18, 1.58, 0.4, 0.66, "#E8B7A0"]] as const).map(([x, y, w, h, color]) => (
        <group key={x}>
          <Block position={[x, y, -3.9]} size={[w, h, 0.02]} color={color} />
          <Block position={[x, y + h / 2, -3.88]} size={[w + 0.06, 0.07, 0.02]} color="#B65F45" />
          {[0, 1, 2].map((row) => <Block key={row} position={[x, y + h / 2 - 0.18 - row * 0.18, -3.88]} size={[w - 0.1, 0.07, 0.01]} color="#4F7186" />)}
        </group>
      ))}
      {([[0.32, "#8FB9A8"], [0.62, "#E7C36A"]] as const).map(([x, color]) => (
        <group key={x}>
          <Block position={[x, 1.38, -3.9]} size={[0.29, 0.44, 0.02]} color={color} />
          <Block position={[x, 1.63, -3.88]} size={[0.33, 0.11, 0.02]} color="#B65F45" />
        </group>
      ))}
      <Block position={[0.89, 1.42, -3.88]} size={[0.07, 0.5, 0.02]} color="#6B4A32" />
      <mesh position={[0.86, 1.76, -3.87]} scale={[1.4, 0.8, 0.15]}>
        <icosahedronGeometry args={[0.2, 0]} />
        <meshStandardMaterial color="#4A7656" flatShading />
      </mesh>
      <Block position={[0, 1.7, -3.85]} size={[0.04, 1.1, 0.02]} color="#8C5A38" />
      {/* Illustrated menu board: a cup, then three items with prices left blank. */}
      <Block position={[2.55, 1.65, -3.94]} size={[1.05, 1.2, 0.04]} color="#8C5A38" />
      <Block position={[2.55, 1.65, -3.9]} size={[0.92, 1.07, 0.03]} color="#2F3B35" />
      <Block position={[2.52, 1.98, -3.87]} size={[0.22, 0.17, 0.02]} color="#E39A68" />
      <Block position={[2.69, 1.99, -3.87]} size={[0.08, 0.09, 0.02]} color="#E39A68" />
      {[1.7, 1.48, 1.26].map((y) => (
        <group key={y}>
          <Block position={[2.45, y, -3.87]} size={[0.46, 0.06, 0.02]} color="#F4EEDC" />
          <Block position={[2.86, y, -3.87]} size={[0.12, 0.06, 0.02]} color="#E7C36A" />
        </group>
      ))}
      {/* The postcard's terracotta mug, on the counter under the window. */}
      <Cyl at={[-0.65, 1.23, -3.05]} args={[0.18, 0.14, 0.34, 10]} color="#B87953" />
      <mesh position={[-0.45, 1.24, -3.05]}>
        <torusGeometry args={[0.1, 0.035, 6, 10]} />
        <meshStandardMaterial color="#925937" />
      </mesh>
      {[-1.7, 1.7].map((x) => (
        <group key={x} position={[x, 0, -2.7]}>
          <Block position={[0, 2.55, 0]} size={[0.03, 0.5, 0.03]} color="#5C4632" />
          <Cyl at={[0, 2.18, 0]} args={[0.08, 0.34, 0.28, 10]} color="#C4784A" />
          <Cyl at={[0, 2.01, 0]} args={[0.14, 0.14, 0.08, 8]} color="#FFD58A" glow />
          <pointLight position={[-x * 0.35, 1.75, -0.15]} intensity={4.5} distance={3.2} color="#FFB55C" />
        </group>
      ))}
    </group>
  );
  if (slug === "garden") return (
    <group>
      {stools}
      {([[0.08, 4.1], [-0.14, 3.3], [0.12, 2.5], [-0.1, 1.65], [0.12, 0.8], [-0.06, -0.05], [0.08, -0.85]]).map(([x, z], i) => (
        <mesh key={i} position={[x, 0.014, z]} rotation={[0, i * 1.3, 0]} scale={[1.25, 1, 0.8]}>
          <cylinderGeometry args={[0.36, 0.36, 0.025, 5 + (i % 3)]} />
          <meshStandardMaterial color={i % 2 ? "#D7CBB0" : "#EBE1C8"} flatShading />
        </mesh>
      ))}
      {([[-3.55, -3.2], [3.7, 0.2], [-3.6, 3.1]]).map(([cx, cz], c) => (
        <group key={c} position={[cx, 0, cz]}>
          {([[0, 0, 0.5], [0.5, 0.25, 0.32], [-0.35, 0.45, 0.27], [0.15, -0.55, 0.36], [-0.45, -0.2, 0.22], [0.35, 0.7, 0.2]]).map(([x, z, r], i) => (
            <mesh key={i} position={[x, r * 0.6, z]} rotation={[0, i + c, 0]} scale={[1, 0.8, 1]}>
              <icosahedronGeometry args={[r, 0]} />
              <meshStandardMaterial color={["#4A7656", "#7FA66E", "#5E8C63"][(i + c) % 3]} flatShading />
            </mesh>
          ))}
          {([[0.2, 0.6, 0.2], [-0.35, 0.35, 0.55], [0.55, 0.4, 0.3]]).map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]}>
              <icosahedronGeometry args={[0.09, 0]} />
              <meshStandardMaterial color={["#F2B84B", "#E98C7A", "#F6F1E8"][c]} flatShading />
            </mesh>
          ))}
        </group>
      ))}
      <pointLight position={[0.5, 1.8, 1.5]} intensity={4} distance={5} color="#FFD58A" />
      {/* Blue-and-white mosaic planter beside the path. */}
      <group position={[1.35, 0, 3.25]} scale={1.15}>
        <Cyl at={[0, 0.25, 0]} args={[0.42, 0.32, 0.5, 12]} color="#F5F2E8" />
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i % 12) / 12 * Math.PI * 2, y = i < 12 ? 0.17 : 0.35, r = i < 12 ? 0.37 : 0.4;
          return <Block key={i} position={[Math.sin(a) * r, y + (i % 2) * 0.05, Math.cos(a) * r]} rotation={[0, a, 0]} size={[0.13, 0.13, 0.05]} color={i % 3 ? "#2F67A0" : "#173F6E"} />;
        })}
        <mesh position={[0, 0.68, 0]}>
          <icosahedronGeometry args={[0.34, 0]} />
          <meshStandardMaterial color="#4A7656" flatShading />
        </mesh>
      </group>
    </group>
  );
  if (slug === "lounge") return (
    <group>
      {stools}
      <Block position={[-1.75, 0.62, 0.35]} size={[0.18, 0.3, 0.36]} color="#F3E3D0" />
      {/* Mustard floor lamp beside the sofa. */}
      <group position={[-2.85, 0, -0.5]} scale={1.15}>
        <Cyl at={[0, 0.65, 0]} args={[0.035, 0.05, 1.3, 8]} color="#5C534C" />
        <Cyl at={[0, 1.42, 0]} args={[0.2, 0.38, 0.36, 10]} color="#D5A021" glow />
        <pointLight position={[0.8, 1.1, 0.3]} intensity={9} distance={3.6} color="#FFA83D" />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.85, 0.02, -0.2]} scale={[1, 1.25, 1]}>
        <circleGeometry args={[1, 24]} />
        <meshBasicMaterial color="#FFB347" transparent opacity={0.34} depthWrite={false} />
      </mesh>
      <group>
        {[-0.88, 0.58].map((z) => <Block key={z} position={[-1.7, 0.42, z]} size={[0.74, 0.42, 0.18]} color="#5C6B8A" />)}
        {/* Muted throw draped over the near arm. */}
        <Block position={[-1.68, 0.66, 0.58]} size={[0.66, 0.07, 0.3]} color="#B9776A" />
        <Block position={[-1.68, 0.4, 0.71]} size={[0.66, 0.52, 0.05]} color="#B9776A" />
        {[0.46, 0.26].map((y) => <Block key={y} position={[-1.68, y, 0.745]} size={[0.66, 0.06, 0.02]} color="#F3E3D0" />)}
      </group>
      {/* Patchwork throw over the other sofa. */}
      {["#B9655A", "#D5A021", "#6F8574", "#F3E3D0", "#7D6A91", "#C4784A"].map((color, i) => (
        <Block key={color} position={[1.5 + (i % 2) * 0.35, 0.51, 0.02 + Math.floor(i / 2) * 0.21]} size={[0.34, 0.05, 0.2]} color={color} />
      ))}
      {/* Rainy window. */}
      <Block position={[0, 1.7, -3.93]} size={[2.15, 1.1, 0.02]} color="#586C86" />
      {Array.from({ length: 21 }, (_, i) => (
        <Block key={i} position={[-0.95 + (i % 7) * 0.31 + Math.floor(i / 7) * 0.07, 1.35 + Math.floor(i / 7) * 0.34, -3.9]} rotation={[0, 0, -0.3]} size={[0.025, 0.2, 0.01]} color="#D5E6F5" />
      ))}
    </group>
  );
  if (slug === "study") return (
    <group>
      <Patch at={[0, 0.006, 0.1]} r={2.3} color="#6F928B" />
      {SEATS.map(([x, z]) => <Cyl key={`${x},${z}`} at={[x, 0.22, z]} args={[0.27, 0.3, 0.44, 10]} color="#3E6C68" />)}
      {/* The postcard's open book, as a large notebook. */}
      <Block position={[0.12, 0.555, -3.05]} size={[1, 0.03, 0.66]} color="#2F5F5A" />
      {[-0.115, 0.355].map((x) => (
        <group key={x}>
          <Block position={[x, 0.585, -3.05]} size={[0.45, 0.03, 0.6]} color="#FFF9E9" />
          {[-3.2, -3.05, -2.9].map((z) => <Block key={z} position={[x, 0.605, z]} size={[0.33, 0.005, 0.03]} color="#658275" />)}
        </group>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.45, 0.63, -3.1]} scale={[1.5, 0.6, 1]}>
        <circleGeometry args={[0.55, 24]} />
        <meshBasicMaterial color="#FFC45C" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {/* Green banker's lamp. */}
      <group position={[0.85, 0.54, -3.1]}>
        <Cyl at={[0, 0.03, 0]} args={[0.17, 0.19, 0.06, 10]} color="#B8963E" />
        <Cyl at={[0, 0.22, 0]} args={[0.03, 0.03, 0.38, 8]} color="#B8963E" />
        <mesh position={[0, 0.45, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.17, 0.17, 0.6, 10]} />
          <meshStandardMaterial color="#1F7A52" emissive="#1F7A52" emissiveIntensity={0.35} />
        </mesh>
        <pointLight position={[-0.35, 0.55, 0.25]} intensity={4} distance={2.4} color="#FFCB6B" />
      </group>
      {/* Pencil tray. */}
      <Block position={[-0.9, 0.57, -3.05]} size={[0.5, 0.06, 0.36]} color="#3E5C57" />
      {["#E0A92E", "#B9524A", "#F6F1E8"].map((color, i) => <Block key={color} position={[-0.9, 0.62, -3.15 + i * 0.1]} size={[0.42, 0.045, 0.045]} color={color} />)}
    </group>
  );
  return null;
}

// Fixed spots for a neutral label. The app has no reliable per-seat availability.
const SEATING: Record<string, Spot> = {
  campfire: [1.4, 0.8, -1.3], cafe: [2.2, 0.8, 1.15], garden: [0, 1, -1.6], lounge: [1.7, 1.1, -0.4], study: [2.2, 0.8, 1.15],
};

function RoomCamera({ slug, onFrameSeats }: { slug: string; onFrameSeats: (anchors: Seat[]) => void }) {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    camera.left = -size.width / 2;
    camera.right = size.width / 2;
    camera.top = size.height / 2;
    camera.bottom = -size.height / 2;
    camera.zoom = Math.min(size.width / 9.7, size.height / 8.4) * 1.08;
    camera.lookAt(0, 1.05, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // Both seats and camera are stationary. Project tags only when the view is
    // framed, and keep all their DOM in the same React tree as the controls.
    onFrameSeats([...SEATS.map(([x, z]): Spot => [x, 1.57, z]), SEATING[slug] ?? SEATING.lounge].map((spot) => {
      const p = new Vector3(...spot).project(camera);
      return [(p.x + 1) * 50, (1 - p.y) * 50];
    }));
    invalidate();
  }, [camera, size.width, size.height, invalidate, onFrameSeats, slug]);
  return null;
}

function GlGuard({ onLost }: { onLost: () => void }) {
  const { gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      onLost();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, onLost]);
  return null;
}

const WALK_KEYS = new Set(["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"]);

function Player({ color, stick, calm, furniture, paused, label, onMoved }: {
  color: string; stick: RefObject<Stick>; calm: boolean; furniture: RefObject<Group | null>; paused: boolean;
  label?: RefObject<HTMLSpanElement | null>; onMoved?: () => void;
}) {
  const body = useRef<Group>(null);
  const keys = useRef<Record<string, boolean>>({});
  const motion = useRef<Motion>({ moving: false });
  const yaw = useRef(Math.PI);
  const invalidate = useThree((s) => s.invalidate);
  const solids = useRef<ReturnType<typeof furnitureFootprints>>([]);
  useLayoutEffect(() => {
    if (furniture.current) solids.current = furnitureFootprints(furniture.current);
  }, [furniture]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (paused || !WALK_KEYS.has(key) || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const el = event.target instanceof Element ? event.target : null;
      if (!el?.closest("[data-move-pad]") && el?.closest("input, textarea, select, [contenteditable], button, a")) return;
      if (key.startsWith("arrow")) event.preventDefault();
      if (keys.current[key]) return;
      keys.current[key] = true;
      invalidate();
    };
    const up = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (!keys.current[key]) return;
      delete keys.current[key];
      invalidate();
    };
    const stop = () => {
      keys.current = {};
      stick.current.x = 0;
      stick.current.z = 0;
      invalidate();
    };
    const onHide = () => {
      if (document.hidden) stop();
    };
    const onFocus = (event: FocusEvent) => {
      const el = event.target as HTMLElement | null;
      if (el?.closest?.("[data-move-pad]")) return;
      if (el?.closest?.("button, a, textarea, input, select, [contenteditable]")) stop();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", onHide);
    document.addEventListener("focusin", onFocus);
    return () => {
      stop();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", onHide);
      document.removeEventListener("focusin", onFocus);
    };
  }, [stick, paused, invalidate]);

  const point = useRef(new Vector3());
  const placeLabel = (camera: Parameters<Vector3["project"]>[0]) => {
    const tag = label?.current;
    if (!tag || !body.current) return;
    const p = point.current.set(body.current.position.x, 1.5, body.current.position.z).project(camera);
    tag.style.left = `${(p.x + 1) * 50}%`;
    tag.style.top = `${(1 - p.y) * 50}%`;
  };

  useFrame(({ camera }, delta) => {
    const rig = body.current;
    if (!rig) return;
    motion.current.moving = false;
    placeLabel(camera);
    if (paused || document.hidden) return;
    const step = Math.min(delta, 0.05);
    const pressed = keys.current;
    let x = stick.current.x;
    let z = stick.current.z;
    if (pressed.arrowup || pressed.w) z -= 1;
    if (pressed.arrowdown || pressed.s) z += 1;
    if (pressed.arrowleft || pressed.a) x -= 1;
    if (pressed.arrowright || pressed.d) x += 1;
    if (!x && !z) return;
    const next = walk(rig.position.x, rig.position.z, x, z, step, solids.current);
    motion.current.moving = next.x !== rig.position.x || next.z !== rig.position.z;
    rig.position.set(next.x, 0, next.z);
    placeLabel(camera);
    if (motion.current.moving) onMoved?.();
    const heading = Math.atan2(x, z);
    yaw.current = calm ? heading : dampAngle(yaw.current, heading, 12, step);
    rig.rotation.y = yaw.current;
    if (motion.current.moving) invalidate();
  }, -1); // Update the rig before Human reads its walking pose for this frame.

  return (
    <group ref={body} position={[0, 0, 2.9]} rotation={[0, Math.PI, 0]}>
      <Blob at={[0, 0]} r={0.28} />
      <Human color={color} pose="stand" motion={motion} calm={calm} />
    </group>
  );
}

function FlatRoom({ slug }: { slug: string }) {
  return (
    <div>
      <PlaceArt slug={slug} />
      <p className="px-3 py-3 text-sm text-soft">
        This browser can’t show the room view. Who is here, the messages, Help, and Leave still work.
      </p>
    </div>
  );
}

// Decoration only: no messages, not in the people list, not counted as members.
const BOTS = [
  { name: "Kopi · bot", color: "#B87953", seat: 1 },
  { name: "Teh · bot", color: "#536483", seat: 5 },
];

// Local demos only. DEV is false in every production build, whatever the env file says.
const DEMO_PEOPLE = import.meta.env.DEV && import.meta.env.VITE_DEMO_PEOPLE === "true";

function Seated({ person, seat, calm }: { person: Presence; seat: Seat; calm: boolean }) {
  const facing = Math.atan2(-seat[0], -seat[1]);
  return (
    <group position={[seat[0], 0, seat[1]]} rotation={[0, facing, 0]}>
      <Human color={tone(person.avatar_key)} pose="sit" calm={calm} />
    </group>
  );
}

export function PlaceSpace({
  slug,
  people,
  selfId,
  selfAvatar,
  paused = false,
}: {
  slug: string;
  people: Presence[];
  selfId: string;
  selfAvatar: string;
  paused?: boolean;
}) {
  const room = ROOM[slug] ?? ROOM.lounge;
  const others = people.filter((person) => person.user_id !== selfId).slice(0, SEATS.length);
  const [anchors, setAnchors] = useState<Seat[]>([]);
  const stick = useRef<Stick>({ x: 0, z: 0 });
  const furniture = useRef<Group>(null);
  const requestFrame = useRef<() => void>(() => {});
  const [calm, setCalm] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setCalm(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  const campfire = slug === "campfire";
  const youRef = useRef<HTMLSpanElement>(null);
  const [hint, setHint] = useState(true);
  const hideHint = useCallback(() => setHint(false), []);
  useEffect(() => {
    const timer = window.setTimeout(hideHint, 7000);
    return () => window.clearTimeout(timer);
  }, [hideHint]);
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const seating = anchors[SEATS.length];
  // Only when presence has loaded and nobody else is here, so bots never mix with real people.
  const bots = people.length > 0 && others.length === 0
    ? DEMO_PEOPLE ? BOTS.map((bot, i) => ({ ...bot, name: ["Mei", "Arif"][i] })) : BOTS
    : [];
  const [flat, setFlat] = useState(() => !webglAvailable());
  const loseGl = useCallback(() => setFlat(true), []);
  if (flat) return <FlatRoom slug={slug} />;
  return (
    <div>
      <div className="room-canvas relative isolate h-[34vh] min-h-36 w-full max-h-96 overflow-hidden" aria-hidden="true">
        <Canvas
          orthographic
          camera={{ position: [0, 7.5, 8.6], near: 0.1, far: 40 }}
          frameloop="demand"
          onCreated={({ invalidate }) => { requestFrame.current = invalidate; }}
          dpr={calm ? 1 : [1, 1.5]}
          gl={{ antialias: !calm, powerPreference: "low-power" }}
        >
          <GlGuard onLost={loseGl} />
          <RoomCamera slug={slug} onFrameSeats={setAnchors} />
          <color attach="background" args={[room.sky]} />
          <hemisphereLight args={[({ cafe: "#FFE4C2", lounge: "#DCE0F2", study: "#E8F1E6" } as Record<string, string>)[slug] ?? (slug === "garden" ? "#FFE3AE" : "#FFF6E8"), room.floor, campfire ? 1.5 : slug === "garden" ? 1.55 : 1.05]} />
          <directionalLight position={[-3, 6, 4]} color={slug === "garden" ? "#FFC978" : "#FFFFFF"} intensity={campfire ? 0.8 : slug === "garden" ? 1.5 : 0.9} />
          <Shell slug={slug} />
          {bots.map(({ name, color, seat }) => (
            <group key={name} position={[SEATS[seat][0], 0, SEATS[seat][1]]} rotation={[0, Math.atan2(-SEATS[seat][0], -SEATS[seat][1]), 0]}>
              <Human color={color} pose="sit" calm={calm} />
            </group>
          ))}
          <Ambience slug={slug} calm={calm} seats={SEATS} />
          {campfire ? <CampfireScenery /> : <RoomDetails slug={slug} />}
          <group ref={furniture}><Furnishings slug={slug} /></group>
          <Player color={tone(selfAvatar)} stick={stick} calm={calm} furniture={furniture} paused={paused} label={youRef} onMoved={hideHint} />
          {others.map((person, index) => (
            <Seated key={person.visit_id} person={person} seat={SEATS[index]} calm={calm} />
          ))}
        </Canvas>
        {(
          <span ref={youRef} data-cue="you" className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-full bg-ink px-2 text-xs font-semibold text-paper">You</span>
        )}
        {bots.map(({ name, seat }) => anchors[seat] ? (
          <span key={name} data-cue="bot" className={`pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full px-2 text-xs ${DEMO_PEOPLE ? "-translate-y-full bg-raised/95 font-semibold text-ink" : "border border-dashed border-soft bg-paper text-soft"}`} style={{ left: `${anchors[seat][0]}%`, top: `${anchors[seat][1]}%` }}>{name}</span>
        ) : null)}
        {seating && bots.length === 0 ? (
          <span data-cue="seat" className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full border border-campfire bg-raised px-2 text-xs font-semibold text-ink" style={{ left: `${seating[0]}%`, top: `${seating[1]}%` }}>Seating area</span>
        ) : null}
        {hint ? (
          <p data-cue="hint" className="pointer-events-none absolute inset-x-2 top-1 rounded-lg bg-raised px-2 py-1 text-center text-sm text-ink">
            {touch ? "Hold a direction button to walk." : "Walk with arrow keys, WASD, or the buttons."}
          </p>
        ) : null}
        {others.map((person, i) => anchors[i] && (
          <span key={person.visit_id}
            className="pointer-events-none absolute max-w-[32%] -translate-x-1/2 -translate-y-full truncate rounded-full bg-raised/95 px-2 text-xs font-semibold text-ink"
            style={{ left: `${anchors[i][0]}%`, top: `${anchors[i][1]}%` }}>
            {person.pseudonym}{person.listening_badge ? " · Happy to listen" : ""}
          </span>
        ))}
      </div>
      {/* Below the two-column layout, the right gutter is where the floating Help button sits. */}
      <div className="border-t border-line bg-paper p-1.5 max-lg:pr-16 max-sm:[&_button]:px-0 max-sm:[&_button]:text-xs">
        <MovePad stick={stick} onChange={() => requestFrame.current()} disabled={paused} />
      </div>
    </div>
  );
}
