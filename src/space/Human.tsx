import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

export type Motion = { moving: boolean };

const SKIN = "#E4BFA0";
const SKIN_DEEP = "#C9926E";
const HAIR = "#3A2C28";
const EYE = "#243028";

function cloth(hex: string, toward: number, amount: number) {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  const channel = (shift: number) => {
    const current = (value >> shift) & 255;
    return Math.round(current + (toward - current) * amount);
  };
  return `#${[channel(16), channel(8), channel(0)]
    .map((part) => part.toString(16).padStart(2, "0"))
    .join("")}`;
}

function Limb({
  length,
  radius,
  color,
  children,
}: {
  length: number;
  radius: number;
  color: string;
  children?: ReactNode;
}) {
  return (
    <group>
      <mesh position={[0, -length / 2, 0]} castShadow>
        <capsuleGeometry args={[radius, Math.max(0.04, length - radius * 2), 6, 10]} />
        <meshStandardMaterial color={color} roughness={0.62} />
      </mesh>
      {children}
    </group>
  );
}

export function Human({
  color,
  pose,
  motion,
}: {
  color: string;
  pose: "stand" | "sit";
  motion?: RefObject<Motion>;
}) {
  const hip = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const kneeL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const kneeR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const elbowL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const elbowR = useRef<Group>(null);
  const spine = useRef<Group>(null);
  const head = useRef<Group>(null);
  const phase = useRef(0);
  const shirt = color;
  const trousers = useMemo(() => cloth(color, 28, 0.55), [color]);
  const [calm, setCalm] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setCalm(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.05);
    const moving = pose === "stand" && motion?.current.moving === true && !calm;
    if (!calm) phase.current += step * (moving ? 7.2 : 1.4);
    const swing = moving ? Math.sin(phase.current) : Math.sin(phase.current) * 0.06;
    const lift = moving ? Math.max(0, -swing) : 0;

    if (hip.current) {
      hip.current.position.y = 0.78 + (moving ? Math.abs(Math.cos(phase.current)) * 0.03 : 0);
      hip.current.rotation.y = moving ? swing * 0.05 : 0;
    }
    if (calm && pose === "stand") {
      if (legL.current) legL.current.rotation.set(0, 0, 0);
      if (legR.current) legR.current.rotation.set(0, 0, 0);
      if (kneeL.current) kneeL.current.rotation.set(0, 0, 0);
      if (kneeR.current) kneeR.current.rotation.set(0, 0, 0);
      if (armL.current) armL.current.rotation.set(0.15, 0, 0.18);
      if (armR.current) armR.current.rotation.set(0.15, 0, -0.18);
      if (elbowL.current) elbowL.current.rotation.set(0.2, 0, 0);
      if (elbowR.current) elbowR.current.rotation.set(0.2, 0, 0);
      if (spine.current) spine.current.rotation.set(0, 0, 0);
      if (head.current) head.current.rotation.set(0, 0, 0);
      return;
    }

    if (pose === "sit") {
      if (legL.current) legL.current.rotation.x = -1.25;
      if (legR.current) legR.current.rotation.x = -1.25;
      if (kneeL.current) kneeL.current.rotation.x = 1.35;
      if (kneeR.current) kneeR.current.rotation.x = 1.35;
      if (armL.current) armL.current.rotation.x = 0.25;
      if (armR.current) armR.current.rotation.x = 0.25;
      if (elbowL.current) elbowL.current.rotation.x = 0.8;
      if (elbowR.current) elbowR.current.rotation.x = 0.8;
      if (spine.current) spine.current.rotation.x = 0.08;
      if (head.current) head.current.rotation.x = -0.05;
      return;
    }

    if (legL.current) legL.current.rotation.x = swing * 0.32;
    if (legR.current) legR.current.rotation.x = -swing * 0.32;
    if (kneeL.current) kneeL.current.rotation.x = 0.12 + lift * 0.35;
    if (kneeR.current) kneeR.current.rotation.x = 0.12 + Math.max(0, swing) * 0.35;
    if (armL.current) {
      armL.current.rotation.x = -swing * 0.65;
      armL.current.rotation.z = 0.18;
    }
    if (armR.current) {
      armR.current.rotation.x = swing * 0.65;
      armR.current.rotation.z = -0.18;
    }
    if (elbowL.current) elbowL.current.rotation.x = 0.2 + Math.abs(swing) * 0.2;
    if (elbowR.current) elbowR.current.rotation.x = 0.2 + Math.abs(swing) * 0.2;
    if (spine.current) spine.current.rotation.x = moving ? 0.06 : Math.sin(phase.current) * 0.02;
    if (head.current) head.current.rotation.y = calm ? 0 : Math.sin(phase.current * 0.35) * 0.12;
  });

  return (
    <group position={[0, pose === "sit" ? 0.42 : 0, 0]}>
      <group ref={hip} position={[0, 0.78, 0]}>
        <mesh position={[0, 0.02, 0]} castShadow>
          <sphereGeometry args={[0.09, 16, 12]} />
          <meshStandardMaterial color={trousers} roughness={0.75} />
        </mesh>
        <group ref={legL} position={[-0.08, -0.02, 0]}>
          <Limb length={0.38} radius={0.06} color={trousers} />
          <group ref={kneeL} position={[0, -0.38, 0]}>
            <Limb length={0.36} radius={0.048} color={SKIN} />
            <mesh position={[0, -0.38, 0.04]} castShadow>
              <boxGeometry args={[0.09, 0.045, 0.16]} />
              <meshStandardMaterial color="#2C2623" roughness={0.55} />
            </mesh>
          </group>
        </group>
        <group ref={legR} position={[0.08, -0.02, 0]}>
          <Limb length={0.38} radius={0.06} color={trousers} />
          <group ref={kneeR} position={[0, -0.38, 0]}>
            <Limb length={0.36} radius={0.048} color={SKIN} />
            <mesh position={[0, -0.38, 0.04]} castShadow>
              <boxGeometry args={[0.09, 0.045, 0.16]} />
              <meshStandardMaterial color="#2C2623" roughness={0.55} />
            </mesh>
          </group>
        </group>
        <group ref={spine} position={[0, 0.08, 0]}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <capsuleGeometry args={[0.14, 0.26, 6, 12]} />
            <meshStandardMaterial color={shirt} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.4, 0]}>
            <cylinderGeometry args={[0.045, 0.06, 0.07, 10]} />
            <meshStandardMaterial color={SKIN_DEEP} roughness={0.55} />
          </mesh>
          <group ref={armL} position={[-0.16, 0.32, 0]} rotation={[0.15, 0, 0.18]}>
            <Limb length={0.26} radius={0.042} color={shirt} />
            <group ref={elbowL} position={[0, -0.26, 0]} rotation={[0.2, 0, 0]}>
              <Limb length={0.24} radius={0.034} color={SKIN} />
              <mesh position={[0, -0.26, 0]}>
                <sphereGeometry args={[0.038, 12, 10]} />
                <meshStandardMaterial color={SKIN} roughness={0.5} />
              </mesh>
            </group>
          </group>
          <group ref={armR} position={[0.16, 0.32, 0]} rotation={[0.15, 0, -0.18]}>
            <Limb length={0.26} radius={0.042} color={shirt} />
            <group ref={elbowR} position={[0, -0.26, 0]} rotation={[0.2, 0, 0]}>
              <Limb length={0.24} radius={0.034} color={SKIN} />
              <mesh position={[0, -0.26, 0]}>
                <sphereGeometry args={[0.038, 12, 10]} />
                <meshStandardMaterial color={SKIN} roughness={0.5} />
              </mesh>
            </group>
          </group>
          <group ref={head} position={[0, 0.52, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.13, 24, 18]} />
              <meshStandardMaterial color={SKIN} roughness={0.48} />
            </mesh>
            <mesh position={[0, 0.05, -0.01]} scale={[1.05, 0.62, 1.02]}>
              <sphereGeometry args={[0.135, 20, 14]} />
              <meshStandardMaterial color={HAIR} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.01, 0.11]}>
              <sphereGeometry args={[0.018, 10, 8]} />
              <meshStandardMaterial color={SKIN_DEEP} roughness={0.45} />
            </mesh>
            <mesh position={[-0.045, 0.02, 0.11]}>
              <sphereGeometry args={[0.018, 12, 10]} />
              <meshStandardMaterial color="#F7F4EF" roughness={0.3} />
            </mesh>
            <mesh position={[0.045, 0.02, 0.11]}>
              <sphereGeometry args={[0.018, 12, 10]} />
              <meshStandardMaterial color="#F7F4EF" roughness={0.3} />
            </mesh>
            <mesh position={[-0.045, 0.02, 0.125]}>
              <sphereGeometry args={[0.009, 10, 8]} />
              <meshStandardMaterial color={EYE} roughness={0.3} />
            </mesh>
            <mesh position={[0.045, 0.02, 0.125]}>
              <sphereGeometry args={[0.009, 10, 8]} />
              <meshStandardMaterial color={EYE} roughness={0.3} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
