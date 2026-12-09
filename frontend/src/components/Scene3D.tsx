"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const AMBER = "#e5a93d";
const MUTED = "#9aa4b2";
const OK = "#5cc98a";
const DANGER = "#f0616d";
const TRAIL = 8;
const R = 2.65;
const GLOBE_SCALE = 0.82;
const GLOBE_X = 2.4;
const GLOBE_Y = 0.3;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

const GATE = new THREE.Vector3(0, 0, 0);
const DOOR_DIR = new THREE.Vector3(-1, 0.2, 0.55).normalize();
const DOOR = DOOR_DIR.clone().multiplyScalar(R);
const DECOYS = [
  new THREE.Vector3(1.4, 0.7, 0.4),
  new THREE.Vector3(-1.1, 1.0, -0.5),
  new THREE.Vector3(0.3, -1.4, 0.9),
  new THREE.Vector3(-1.0, -0.7, -1.1),
  new THREE.Vector3(0.7, 0.2, -1.5),
].map((v) => v.setLength(1.55));
const LATERAL: [number, number][] = [
  [0, 2],
  [2, 4],
  [1, 3],
];
const LAT_RINGS = [-40, 0, 40].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return { y: R * Math.sin(a), r: R * Math.cos(a) };
});
const REAL_CUBES = [new THREE.Vector3(-0.4, -0.22, 0), new THREE.Vector3(0.4, -0.22, 0), new THREE.Vector3(0, 0.46, 0)];
const STUB = new Float32Array([-0.95, 0, 0, -1.1, 0, 0, -1.2, 0, 0, -1.35, 0, 0, -1.45, 0, 0, -1.6, 0, 0]);

type Packet = {
  path: THREE.Vector3[];
  lens: number[];
  total: number;
  dur: number;
  off: number;
  target: number;
  prev: number;
};

function makePacket(path: THREE.Vector3[], dur: number, off: number, target: number): Packet {
  const lens: number[] = [];
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const l = path[i].distanceTo(path[i + 1]);
    lens.push(l);
    total += l;
  }
  return { path, lens, total, dur, off, target, prev: 0 };
}

function buildPackets(): Packet[] {
  const list: Packet[] = [];
  for (let i = 0; i < 9; i++) {
    const dir = DOOR_DIR.clone()
      .add(new THREE.Vector3(rand(-0.7, 0.7), rand(-0.6, 0.6), rand(-0.7, 0.7)))
      .normalize();
    const origin = dir.multiplyScalar(rand(7.5, 9));
    const target = i % DECOYS.length;
    list.push(makePacket([origin, DOOR, GATE, DECOYS[target]], rand(5.5, 8), i / 9, target));
  }
  LATERAL.forEach(([a, b], i) => {
    list.push(makePacket([DECOYS[a], DECOYS[b]], 3.2 + i * 0.7, i * 0.37, b));
  });
  return list;
}

function pathAt(p: Packet, u: number, out: THREE.Vector3) {
  let d = Math.max(0, Math.min(1, u)) * p.total;
  for (let i = 0; i < p.lens.length; i++) {
    if (d <= p.lens[i] || i === p.lens.length - 1) {
      const f = p.lens[i] === 0 ? 0 : Math.min(1, d / p.lens[i]);
      return out.lerpVectors(p.path[i], p.path[i + 1], f);
    }
    d -= p.lens[i];
  }
  return out.copy(p.path[p.path.length - 1]);
}

function radialTexture(stops: [number, number][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, a]) => g.addColorStop(o, `rgba(255,255,255,${a})`));
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function crossTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  x.strokeStyle = DANGER;
  x.lineWidth = 8;
  x.lineCap = "round";
  x.beginPath();
  x.moveTo(14, 14);
  x.lineTo(50, 50);
  x.moveTo(50, 14);
  x.lineTo(14, 50);
  x.stroke();
  return new THREE.CanvasTexture(c);
}

function World({ labels }: { labels: MutableRefObject<(HTMLDivElement | null)[]> }) {
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.Group>(null);
  const pts = useRef<THREE.Points>(null);
  const real = useRef<THREE.Group>(null);
  const realSpin = useRef<THREE.Group>(null);
  const nodes = useRef<(THREE.Group | null)[]>([]);
  const glows = useRef<(THREE.Sprite | null)[]>([]);
  const flash = useRef<number[]>(DECOYS.map(() => 0));
  const mouse = useRef({ x: 0, y: 0 });

  const reduce = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const glowTex = useMemo(() => radialTexture([[0, 1], [0.25, 0.45], [1, 0]]), []);
  const dotTex = useMemo(() => radialTexture([[0, 1], [0.45, 0.85], [1, 0]]), []);
  const crossTex = useMemo(() => crossTexture(), []);
  const rim = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { c: { value: new THREE.Color(AMBER) } },
        vertexShader:
          "varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader:
          "varying vec3 vN; uniform vec3 c; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), vec3(0.0, 0.0, 1.0))), 2.6); gl_FragColor = vec4(c * f, f * 0.85); }",
      }),
    [],
  );
  const globe = useMemo(() => {
    const n = 1100;
    const a = new Float32Array(n * 3);
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = ga * i;
      a[i * 3] = Math.cos(th) * r * R;
      a[i * 3 + 1] = y * R;
      a[i * 3 + 2] = Math.sin(th) * r * R;
    }
    return a;
  }, []);
  const coreEdges = useMemo(() => new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.46, 0)), []);
  const cubeEdges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.26, 0.26, 0.26)), []);
  const realLinks = useMemo(() => {
    const a: THREE.Vector3[] = [];
    [[0, 1], [1, 2], [2, 0]].forEach(([i, j]) => a.push(REAL_CUBES[i], REAL_CUBES[j]));
    return new THREE.BufferGeometry().setFromPoints(a);
  }, []);
  const hub = useMemo(() => {
    const a: THREE.Vector3[] = [];
    DECOYS.forEach((d) => a.push(GATE, d));
    return new THREE.BufferGeometry().setFromPoints(a);
  }, []);
  const lat = useMemo(() => {
    const a: THREE.Vector3[] = [];
    LATERAL.forEach(([i, j]) => a.push(DECOYS[i], DECOYS[j]));
    return new THREE.BufferGeometry().setFromPoints(a);
  }, []);
  const doorQuat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), DOOR_DIR), []);
  const packets = useMemo(() => buildPackets(), []);
  const buffers = useMemo(
    () => ({
      pos: new Float32Array(packets.length * TRAIL * 3),
      col: new Float32Array(packets.length * TRAIL * 3),
    }),
    [packets],
  );
  const dust = useMemo(() => {
    const n = 150;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(3.4, 9));
      a[i * 3] = v.x;
      a[i * 3 + 1] = v.y;
      a[i * 3 + 2] = v.z;
    }
    return a;
  }, []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const wp = useMemo(() => new THREE.Vector3(), []);
  const proj = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;

    const t = reduce ? 4 : state.clock.elapsedTime;
    const w = state.size.width;
    const h = state.size.height;
    const wide = w >= 1024;
    const k = Math.min(1, dt * 3);
    const gs = wide ? GLOBE_SCALE : 0.68;

    g.position.x += ((wide ? GLOBE_X : 0) - g.position.x) * k;
    g.position.y += ((wide ? GLOBE_Y : 0) - g.position.y) * k;
    g.scale.setScalar(gs);
    const base = reduce ? 0 : t * 0.07;
    g.rotation.y += (base + mouse.current.x * 0.5 - g.rotation.y) * k;
    g.rotation.x += (mouse.current.y * 0.3 - g.rotation.x) * k;

    const halfH = Math.tan(THREE.MathUtils.degToRad(22.5)) * state.camera.position.z;
    const halfW = halfH * (w / h);
    if (real.current) {
      real.current.visible = wide;
      real.current.position.set(Math.min(halfW - 1.0, GLOBE_X + R * GLOBE_SCALE + 2.3), -halfH + 2.0, 0);
    }
    if (realSpin.current) {
      realSpin.current.rotation.y = t * 0.35;
      realSpin.current.rotation.x = 0.3;
    }

    packets.forEach((pk, i) => {
      const u = (t / pk.dur + pk.off) % 1;
      if (!reduce && pk.prev < 0.93 && u >= 0.93) flash.current[pk.target] = 1;
      pk.prev = u;
      for (let j = 0; j < TRAIL; j++) {
        pathAt(pk, u - j * 0.011, tmp);
        const idx = (i * TRAIL + j) * 3;
        buffers.pos[idx] = tmp.x;
        buffers.pos[idx + 1] = tmp.y;
        buffers.pos[idx + 2] = tmp.z;
        const f = Math.pow(1 - j / TRAIL, 1.8);
        buffers.col[idx] = 1.0 * f;
        buffers.col[idx + 1] = 0.72 * f;
        buffers.col[idx + 2] = 0.26 * f;
      }
    });
    const geo = pts.current?.geometry;
    if (geo) {
      (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    flash.current.forEach((f, i) => {
      const nf = Math.max(0, f - dt * 1.6);
      flash.current[i] = nf;
      const node = nodes.current[i];
      if (node) {
        node.scale.setScalar(1 + nf * 0.9);
        node.rotation.y = t * 0.5 + i;
        node.rotation.x = t * 0.3 + i * 0.7;
      }
      const sp = glows.current[i];
      if (sp) (sp.material as THREE.SpriteMaterial).opacity = 0.14 + nf * 0.75;
    });

    if (core.current) {
      core.current.rotation.y = t * 0.4;
      core.current.rotation.x = t * 0.2;
      core.current.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2));
    }

    const toScreen = (world: THREE.Vector3) => {
      proj.copy(world).project(state.camera);
      return { x: (proj.x * 0.5 + 0.5) * w, y: (-proj.y * 0.5 + 0.5) * h };
    };
    const put = (el: HTMLDivElement | null, x: number, y: number, alpha: number) => {
      if (!el) return;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      el.style.opacity = String(alpha);
    };

    let cx = -999;
    let cy = -999;
    if (core.current) {
      core.current.getWorldPosition(wp);
      const s0 = toScreen(wp);
      cx = s0.x;
      cy = s0.y - 46;
      put(labels.current[0], cx, cy, wide ? 1 : 0);
    }

    const dl: { i: number; x: number; y: number; z: number; a: number }[] = [];
    DECOYS.forEach((_, i) => {
      const nd = nodes.current[i];
      if (!nd) return;
      nd.getWorldPosition(wp);
      const s1 = toScreen(wp);
      const a = THREE.MathUtils.clamp((wp.z + 0.3) / 0.9, 0, 1);
      dl.push({ i, x: s1.x, y: s1.y - 28, z: wp.z, a: wide ? a * 0.95 : 0 });
    });
    dl.forEach((d) => {
      if (Math.abs(d.x - cx) < 120 && Math.abs(d.y - cy) < 30) d.a = 0;
      dl.forEach((o) => {
        if (o !== d && o.z > d.z && Math.abs(o.x - d.x) < 76 && Math.abs(o.y - d.y) < 26) d.a = 0;
      });
    });
    dl.forEach((d) => put(labels.current[1 + d.i], d.x, d.y, d.a));

    if (real.current) {
      wp.copy(real.current.position);
      const s2 = toScreen(wp);
      put(labels.current[6], s2.x, s2.y + 66, wide ? 1 : 0);
    }
  });

  return (
    <>
      <group ref={group}>
        <ambientLight intensity={1.1} />
        <directionalLight position={[4, 5, 6]} intensity={2.4} />
        <directionalLight position={[-5, -2, -3]} intensity={0.9} color="#8ba3c7" />

        <sprite scale={[9, 9, 1]}>
          <spriteMaterial
            map={glowTex}
            color={AMBER}
            transparent
            opacity={0.1}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>

        <mesh>
          <sphereGeometry args={[R + 0.02, 64, 64]} />
          <primitive object={rim} attach="material" />
        </mesh>

        <points>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[globe, 3]} />
          </bufferGeometry>
          <pointsMaterial
            map={dotTex}
            color={AMBER}
            size={0.06}
            sizeAttenuation
            transparent
            opacity={0.8}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>

        {LAT_RINGS.map((r, i) => (
          <mesh key={i} position={[0, r.y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r.r, 0.004, 6, 160]} />
            <meshBasicMaterial color={AMBER} transparent opacity={0.22} />
          </mesh>
        ))}
        <mesh>
          <torusGeometry args={[R, 0.004, 6, 160]} />
          <meshBasicMaterial color={AMBER} transparent opacity={0.16} />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[R, 0.004, 6, 160]} />
          <meshBasicMaterial color={AMBER} transparent opacity={0.16} />
        </mesh>

        <lineSegments geometry={hub}>
          <lineBasicMaterial color={MUTED} transparent opacity={0.4} />
        </lineSegments>
        <lineSegments geometry={lat}>
          <lineBasicMaterial color={AMBER} transparent opacity={0.55} />
        </lineSegments>

        <mesh position={DOOR} quaternion={doorQuat}>
          <torusGeometry args={[0.3, 0.014, 8, 56]} />
          <meshBasicMaterial color={AMBER} />
        </mesh>
        <sprite position={DOOR} scale={[1.2, 1.2, 1]}>
          <spriteMaterial
            map={glowTex}
            color={AMBER}
            transparent
            opacity={0.5}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>

        <group ref={core}>
          <mesh>
            <icosahedronGeometry args={[0.3, 1]} />
            <meshStandardMaterial
              color={AMBER}
              emissive={AMBER}
              emissiveIntensity={0.5}
              flatShading
              roughness={0.35}
              metalness={0.25}
            />
          </mesh>
          <lineSegments geometry={coreEdges}>
            <lineBasicMaterial color="#f6d78b" transparent opacity={0.75} />
          </lineSegments>
        </group>
        <sprite scale={[2.6, 2.6, 1]}>
          <spriteMaterial
            map={glowTex}
            color={AMBER}
            transparent
            opacity={0.55}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>

        {DECOYS.map((d, i) => (
          <group key={i} position={d}>
            <group
              ref={(m) => {
                nodes.current[i] = m;
              }}
            >
              <mesh>
                <octahedronGeometry args={[0.14, 0]} />
                <meshStandardMaterial
                  color="#e7eaf0"
                  emissive="#8ba3c7"
                  emissiveIntensity={0.3}
                  flatShading
                  roughness={0.4}
                  metalness={0.3}
                />
              </mesh>
            </group>
            <sprite
              scale={[0.75, 0.75, 1]}
              ref={(s) => {
                glows.current[i] = s;
              }}
            >
              <spriteMaterial
                map={glowTex}
                color={AMBER}
                transparent
                opacity={0.14}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          </group>
        ))}

        <points ref={pts} frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[buffers.pos, 3]} />
            <bufferAttribute attach="attributes-color" args={[buffers.col, 3]} />
          </bufferGeometry>
          <pointsMaterial
            map={dotTex}
            size={0.2}
            sizeAttenuation
            vertexColors
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>

        <points>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[dust, 3]} />
          </bufferGeometry>
          <pointsMaterial
            map={dotTex}
            color={MUTED}
            size={0.06}
            sizeAttenuation
            transparent
            opacity={0.5}
            depthWrite={false}
          />
        </points>
      </group>

      <group ref={real} visible={false} scale={0.9}>
        <ambientLight intensity={1.0} />
        <directionalLight position={[3, 4, 5]} intensity={2} />
        <group ref={realSpin}>
          {REAL_CUBES.map((c, i) => (
            <group key={i} position={c}>
              <mesh>
                <boxGeometry args={[0.26, 0.26, 0.26]} />
                <meshStandardMaterial color="#1d2a24" emissive={OK} emissiveIntensity={0.35} flatShading roughness={0.5} />
              </mesh>
              <lineSegments geometry={cubeEdges}>
                <lineBasicMaterial color={OK} transparent opacity={0.9} />
              </lineSegments>
            </group>
          ))}
          <lineSegments geometry={realLinks}>
            <lineBasicMaterial color={OK} transparent opacity={0.5} />
          </lineSegments>
          <mesh rotation={[Math.PI / 2.4, 0, 0]}>
            <torusGeometry args={[0.8, 0.011, 8, 64]} />
            <meshBasicMaterial color={OK} transparent opacity={0.7} />
          </mesh>
        </group>
        <sprite scale={[2.2, 2.2, 1]}>
          <spriteMaterial
            map={glowTex}
            color={OK}
            transparent
            opacity={0.22}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        <lineSegments>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[STUB, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color={DANGER} transparent opacity={0.7} />
        </lineSegments>
        <sprite position={[-1.85, 0, 0]} scale={[0.34, 0.34, 1]}>
          <spriteMaterial map={crossTex} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      </group>
    </>
  );
}

const PILL =
  "absolute left-0 top-0 whitespace-nowrap rounded-full border bg-bg/80 font-medium text-fg opacity-0 backdrop-blur-sm transition-opacity duration-300";

export default function Scene3D() {
  const ref = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const [on, setOn] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-0">
      <Canvas
        frameloop={on ? "always" : "never"}
        camera={{ position: [0, 0, 8.5], fov: 45 }}
        dpr={[1, 1.75]}
        gl={{ alpha: true, antialias: true }}
      >
        <World labels={labels} />
      </Canvas>

      <div className="pointer-events-none absolute inset-0 hidden lg:block">
        <div
          ref={(el) => {
            labels.current[0] = el;
          }}
          className={`${PILL} border-brand/50 px-3 py-1 text-xs`}
        >
          <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-brand align-middle" />
          HAProxy <span className="ml-1 font-normal text-muted">load balancer</span>
        </div>
        {DECOYS.map((_, i) => (
          <div
            key={i}
            ref={(el) => {
              labels.current[1 + i] = el;
            }}
            className={`${PILL} border-line-strong px-2.5 py-0.5 text-[11px]`}
          >
            Decoy
          </div>
        ))}
        <div
          ref={(el) => {
            labels.current[6] = el;
          }}
          className={`${PILL} border-ok/50 px-3 py-1 text-center text-xs`}
        >
          <span className="block">Real system</span>
          <span className="block font-normal text-ok">Never reached</span>
        </div>
      </div>
    </div>
  );
}
