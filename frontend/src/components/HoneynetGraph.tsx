"use client";

import { useEffect, useRef } from "react";

type V3 = [number, number, number];
type GNode = { id: string; label: string; p: V3; core?: boolean };

const NODES: GNode[] = [
  { id: "gw", label: "gateway", p: [0, 0, 0], core: true },
  { id: "jump01", label: "jump01", p: [-0.95, -0.5, 0.5] },
  { id: "web01", label: "web01", p: [0.95, -0.55, 0.35] },
  { id: "ftp01", label: "ftp01", p: [0.8, 0.6, -0.7] },
  { id: "nas01", label: "nas01", p: [-0.75, 0.65, -0.6] },
  { id: "db01", label: "db01", p: [0.05, -0.15, -1.05] },
];

const EDGES: { a: string; b: string; lateral?: boolean }[] = [
  { a: "gw", b: "jump01" },
  { a: "gw", b: "web01" },
  { a: "gw", b: "ftp01" },
  { a: "gw", b: "nas01" },
  { a: "gw", b: "db01" },
  { a: "jump01", b: "db01", lateral: true },
];

const BRAND = "229,169,61";
const MUTED = "154,164,178";

export default function HoneynetGraph() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let raf = 0;

    const dust: V3[] = Array.from({ length: 80 }, (_, i) => {
      const y = 1 - (i / 79) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = i * 2.399963;
      return [Math.cos(th) * r * 1.5, y * 1.5, Math.sin(th) * r * 1.5];
    });

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const project = (p: V3, a: number) => {
      const [x, y, z] = p;
      const x1 = x * Math.cos(a) + z * Math.sin(a);
      const z1 = -x * Math.sin(a) + z * Math.cos(a);
      const tilt = 0.28;
      const y2 = y * Math.cos(tilt) - z1 * Math.sin(tilt);
      const z2 = y * Math.sin(tilt) + z1 * Math.cos(tilt);
      const k = 3.4 / (3.4 - z2);
      const s = Math.min(w, h) * 0.3;
      return { x: w / 2 + x1 * s * k, y: h / 2 + y2 * s * k, z: z2, k };
    };

    const draw = (t: number) => {
      const a = reduce ? 0.6 : t * 0.00018;
      ctx.clearRect(0, 0, w, h);

      for (const d of dust) {
        const q = project(d, a);
        const alpha = 0.1 + 0.25 * ((q.z + 1.6) / 3.2);
        ctx.fillStyle = `rgba(${MUTED},${alpha})`;
        ctx.beginPath();
        ctx.arc(q.x, q.y, 1.1 * q.k, 0, Math.PI * 2);
        ctx.fill();
      }

      const pts = new Map(NODES.map((n) => [n.id, project(n.p, a)]));

      EDGES.forEach((e, i) => {
        const A = pts.get(e.a)!;
        const B = pts.get(e.b)!;
        ctx.strokeStyle = e.lateral ? `rgba(${BRAND},0.55)` : `rgba(${MUTED},0.22)`;
        ctx.lineWidth = e.lateral ? 1.4 : 1;
        ctx.setLineDash(e.lateral ? [5, 5] : []);
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, B.y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (!reduce && !e.lateral) {
          const u = (t / 2600 + i * 0.37) % 1;
          ctx.fillStyle = `rgba(${BRAND},0.9)`;
          ctx.beginPath();
          ctx.arc(A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      const order = [...NODES].sort((m, n) => pts.get(m.id)!.z - pts.get(n.id)!.z);
      ctx.font = "11px ui-monospace, SFMono-Regular, monospace";
      for (const n of order) {
        const q = pts.get(n.id)!;
        const depth = 0.55 + 0.45 * ((q.z + 1.2) / 2.4);
        const r = (n.core ? 6.5 : 4.2) * q.k;

        if (n.core) {
          ctx.strokeStyle = `rgba(${BRAND},0.35)`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(q.x, q.y, r + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = n.core ? `rgb(${BRAND})` : `rgba(231,234,240,${depth})`;
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(${MUTED},${depth})`;
        ctx.fillText(n.label, q.x + r + 7, q.y + 4);
      }
    };

    resize();
    const loop = (t: number) => {
      draw(t);
      raf = requestAnimationFrame(loop);
    };
    if (reduce) draw(0);
    else raf = requestAnimationFrame(loop);

    const onResize = () => {
      resize();
      if (reduce) draw(0);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className="block h-full w-full"
      role="img"
      aria-label="Rotating diagram of the gateway and five decoy hosts"
    />
  );
}