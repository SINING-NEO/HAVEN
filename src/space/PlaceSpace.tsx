import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { Vector3, type Group } from "three";
import { avatarTones } from "../components/Avatar";
import { PlaceArt } from "../components/PlaceArt";
import type { Presence } from "../lib/types";
import { Human, type Motion } from "./Human";
import { MovePad, type Stick } from "./MovePad";
import { webglAvailable } from "./webgl";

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
          <Block position={[-4.05, 1.45, 0]} size={[0.12, 2.9, 8.3]} color={room.wall} />
          <Block position={[4.05, 1.45, 0]} size={[0.12, 2.9, 8.3]} color={room.wall} />
          <Block position={[-2.35, 1.45, 4.05]} size={[3.5, 2.9, 0.12]} color={room.wall} />
          <Block position={[2.35, 1.45, 4.05]} size={[3.5, 2.9, 0.12]} color={room.wall} />
          <Block position={[0, 0.08, -3.95]} size={[8.1, 0.12, 0.06]} color={room.trim} />
          <mesh position={[0, 2.85, 0]}>
            <boxGeometry args={[8.2, 0.06, 8.2]} />
            <meshStandardMaterial color="#F6F1E8" roughness={1} />
          </mesh>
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
      <Block position={[-1.7, 0.32, -0.15]} size={[0.7, 0.32, 1.3]} color="#FFFCF7" />
      <Block position={[-1.7, 0.62, -0.55]} size={[0.7, 0.42, 0.16]} color="#5C6B8A" />
      <Block position={[1.7, 0.32, -0.15]} size={[0.7, 0.32, 1.3]} color="#FFFCF7" />
      <Block position={[1.7, 0.62, 0.25]} size={[0.7, 0.42, 0.16]} color="#5C6B8A" />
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

function NameTag({ name, listening }: { name: string; listening: boolean }) {
  return (
    <Html position={[0, 1.85, 0]} center distanceFactor={7} style={{ pointerEvents: "none" }}>
      <span
        style={{
          display: "block",
          whiteSpace: "nowrap",
          borderRadius: 999,
          background: "rgba(255,252,247,0.92)",
          color: "#1F1A17",
          padding: "2px 8px",
          font: "600 13px 'Source Sans 3', sans-serif",
        }}
      >
        {name}
        {listening ? " · Happy to listen" : ""}
      </span>
    </Html>
  );
}

function typingTarget(target: EventTarget | null) {
  const tag = (target as HTMLElement | null)?.tagName;
  return tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT";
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

function Player({ color, stick, calm }: { color: string; stick: RefObject<Stick>; calm: boolean }) {
  const body = useRef<Group>(null);
  const keys = useRef<Record<string, boolean>>({});
  const motion = useRef<Motion>({ moving: false });
  const yaw = useRef(Math.PI);
  const camYaw = useRef(Math.PI);
  const { camera } = useThree();
  const desired = useMemo(() => new Vector3(), []);
  const look = useMemo(() => new Vector3(), []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (typingTarget(event.target)) return;
      const key = event.key.toLowerCase();
      if (key.startsWith("arrow")) event.preventDefault();
      keys.current[key] = true;
    };
    const up = (event: KeyboardEvent) => {
      keys.current[event.key.toLowerCase()] = false;
    };
    const stop = () => {
      keys.current = {};
      stick.current.x = 0;
      stick.current.z = 0;
    };
    const onHide = () => {
      if (document.hidden) stop();
    };
    const onFocus = (event: FocusEvent) => {
      const el = event.target as HTMLElement | null;
      if (el?.closest?.("[data-move-pad]")) return;
      if (typingTarget(event.target) || el?.closest?.("button, a, textarea, input, select")) stop();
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
  }, [stick]);

  useFrame((_, delta) => {
    const rig = body.current;
    if (!rig) return;
    const step = Math.min(delta, 0.05);
    const pressed = keys.current;
    let x = stick.current.x;
    let z = stick.current.z;
    if (pressed.arrowup || pressed.w) z -= 1;
    if (pressed.arrowdown || pressed.s) z += 1;
    if (pressed.arrowleft || pressed.a) x -= 1;
    if (pressed.arrowright || pressed.d) x += 1;
    const moving = x !== 0 || z !== 0;
    motion.current.moving = false;
    if (moving) {
      const length = Math.hypot(x, z);
      const speed = step * 1.7;
      const nextX = Math.min(3.15, Math.max(-3.15, rig.position.x + (x / length) * speed));
      const nextZ = Math.min(3.15, Math.max(-3.15, rig.position.z + (z / length) * speed));
      const clear = Math.hypot(nextX, nextZ) > 1.05;
      const moved =
        clear && (Math.abs(nextX - rig.position.x) > 0.001 || Math.abs(nextZ - rig.position.z) > 0.001);
      if (clear) {
        rig.position.x = nextX;
        rig.position.z = nextZ;
      }
      motion.current.moving = moved;
      yaw.current = dampAngle(yaw.current, Math.atan2(x / length, z / length), calm ? 0 : 10, step);
      if (calm) yaw.current = Math.atan2(x / length, z / length);
    }
    rig.rotation.y = yaw.current;
    camYaw.current = calm ? yaw.current : dampAngle(camYaw.current, yaw.current, 5, step);
    const behind = 2.15;
    desired.set(
      rig.position.x - Math.sin(camYaw.current) * behind,
      1.55,
      rig.position.z - Math.cos(camYaw.current) * behind,
    );
    desired.x = Math.min(3.35, Math.max(-3.35, desired.x));
    desired.z = Math.min(3.35, Math.max(-3.35, desired.z));
    if (calm) camera.position.copy(desired);
    else camera.position.lerp(desired, 1 - Math.exp(-7 * step));
    look.set(
      rig.position.x + Math.sin(camYaw.current) * 1.1,
      1.25,
      rig.position.z + Math.cos(camYaw.current) * 1.1,
    );
    camera.lookAt(look);
  });

  return (
    <group ref={body} position={[0, 0, 2.05]}>
      <Human color={color} pose="stand" motion={motion} />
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
      <NameTag name={person.pseudonym} listening={person.listening_badge} />
    </group>
  );
}

export function PlaceSpace({
  slug,
  people,
  selfId,
  selfAvatar,
}: {
  slug: string;
  people: Presence[];
  selfId: string;
  selfAvatar: string;
}) {
  const room = ROOM[slug] ?? ROOM.lounge;
  const others = people.filter((person) => person.user_id !== selfId).slice(0, SEATS.length);
  const stick = useRef<Stick>({ x: 0, z: 0 });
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
    <div className="relative">
      <div className="h-[34vh] min-h-36 w-full max-h-96" aria-hidden="true">
        <Canvas
          camera={{ position: [0, 1.55, 3.3], fov: 42 }}
          dpr={calm ? 1 : [1, 1.5]}
          gl={{ antialias: !calm, powerPreference: "low-power" }}
        >
          <GlGuard onLost={loseGl} />
          <color attach="background" args={[room.sky]} />
          {slug === "campfire" ? <fog attach="fog" args={["#1B2430", 5, 12]} /> : null}
          <hemisphereLight args={["#F6F1E8", room.floor, 0.7]} />
          <directionalLight position={[3, 6, 2]} intensity={slug === "campfire" ? 0.35 : 1.05} />
          <Shell slug={slug} />
          <Furnishings slug={slug} />
          <Player color={tone(selfAvatar)} stick={stick} calm={calm} />
          {others.map((person, index) => (
            <Seated key={person.visit_id} person={person} seat={SEATS[index]} />
          ))}
        </Canvas>
      </div>
      <div className="absolute left-2 top-2 z-10 max-w-[70%]">
        <MovePad stick={stick} />
      </div>
    </div>
  );
}
