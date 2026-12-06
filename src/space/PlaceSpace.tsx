import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrthographicCamera, Vector3, type Group } from "three";
import { avatarTones } from "../components/Avatar";
import { PlaceArt } from "../components/PlaceArt";
import type { Presence } from "../lib/types";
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
  lounge: { wall: "#E7E2D8", floor: "#C2B29A", trim: "#5C6B8A", sky: "#E4DDD4" },
  study: { wall: "#E6E4DE", floor: "#B89A78", trim: "#3E5C57", sky: "#E6E1D8" },
  campfire: { wall: "#3A332E", floor: "#6B5140", trim: "#B85C38", sky: "#1B2430" },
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
  const open = slug === "garden";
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
      <Block position={[-1.7, 0.24, -0.15]} size={[0.7, 0.48, 1.3]} color="#FFFCF7" />
      <Block position={[-2.02, 0.58, -0.15]} size={[0.16, 0.52, 1.3]} color="#5C6B8A" />
      <Block position={[1.7, 0.24, -0.15]} size={[0.7, 0.48, 1.3]} color="#FFFCF7" />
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0.4]}>
        <planeGeometry args={[1.1, 4.2]} />
        <meshStandardMaterial color="#D7CBB0" />
      </mesh>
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
      <Block position={[0, 0.28, -1.5]} size={[1.4, 0.12, 0.42]} color="#8A6232" />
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

function RoomCamera({ onFrameSeats }: { onFrameSeats: (anchors: Seat[]) => void }) {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    camera.left = -size.width / 2;
    camera.right = size.width / 2;
    camera.top = size.height / 2;
    camera.bottom = -size.height / 2;
    camera.zoom = Math.min(size.width / 9.7, size.height / 8.4);
    camera.lookAt(0, 1.05, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // Both seats and camera are stationary. Project tags only when the view is
    // framed, and keep all their DOM in the same React tree as the controls.
    onFrameSeats(SEATS.map(([x, z]) => {
      const p = new Vector3(x, 1.57, z).project(camera);
      return [(p.x + 1) * 50, (1 - p.y) * 50];
    }));
    invalidate();
  }, [camera, size.width, size.height, invalidate, onFrameSeats]);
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

function Player({ color, stick, calm, furniture, paused }: {
  color: string; stick: RefObject<Stick>; calm: boolean; furniture: RefObject<Group | null>; paused: boolean;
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

  useFrame((_, delta) => {
    const rig = body.current;
    if (!rig) return;
    motion.current.moving = false;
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
    const heading = Math.atan2(x, z);
    yaw.current = calm ? heading : dampAngle(yaw.current, heading, 12, step);
    rig.rotation.y = yaw.current;
    if (motion.current.moving) invalidate();
  }, -1); // Update the rig before Human reads its walking pose for this frame.

  return (
    <group ref={body} position={[0, 0, 2.9]} rotation={[0, Math.PI, 0]}>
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

function Seated({ person, seat }: { person: Presence; seat: Seat }) {
  const facing = Math.atan2(-seat[0], -seat[1]);
  return (
    <group position={[seat[0], 0, seat[1]]} rotation={[0, facing, 0]}>
      <Human color={tone(person.avatar_key)} pose="sit" />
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
  const [flat, setFlat] = useState(() => !webglAvailable());
  const loseGl = useCallback(() => setFlat(true), []);
  if (flat) return <FlatRoom slug={slug} />;
  return (
    <div>
      <div className="relative isolate h-[34vh] min-h-36 w-full max-h-96 overflow-hidden" aria-hidden="true">
        <Canvas
          orthographic
          camera={{ position: [0, 7.5, 8.6], near: 0.1, far: 40 }}
          frameloop="demand"
          onCreated={({ invalidate }) => { requestFrame.current = invalidate; }}
          dpr={calm ? 1 : [1, 1.5]}
          gl={{ antialias: !calm, powerPreference: "low-power" }}
        >
          <GlGuard onLost={loseGl} />
          <RoomCamera onFrameSeats={setAnchors} />
          <color attach="background" args={[room.sky]} />
          {slug === "campfire" ? <fog attach="fog" args={["#1B2430", 12, 22]} /> : null}
          <hemisphereLight args={["#FFF6E8", room.floor, slug === "campfire" ? 0.95 : 1.65]} />
          <directionalLight position={[-3, 6, 4]} intensity={slug === "campfire" ? 0.55 : 1.6} />
          <Shell slug={slug} />
          <group ref={furniture}><Furnishings slug={slug} /></group>
          <Player color={tone(selfAvatar)} stick={stick} calm={calm} furniture={furniture} paused={paused} />
          {others.map((person, index) => (
            <Seated key={person.visit_id} person={person} seat={SEATS[index]} />
          ))}
        </Canvas>
        {others.map((person, i) => anchors[i] && (
          <span key={person.visit_id}
            className="pointer-events-none absolute max-w-[32%] -translate-x-1/2 -translate-y-full truncate rounded-full bg-raised/95 px-2 text-xs font-semibold text-ink"
            style={{ left: `${anchors[i][0]}%`, top: `${anchors[i][1]}%` }}>
            {person.pseudonym}{person.listening_badge ? " · Happy to listen" : ""}
          </span>
        ))}
      </div>
      <div className="border-t border-line bg-paper p-1.5">
        <MovePad stick={stick} onChange={() => requestFrame.current()} disabled={paused} />
      </div>
    </div>
  );
}
