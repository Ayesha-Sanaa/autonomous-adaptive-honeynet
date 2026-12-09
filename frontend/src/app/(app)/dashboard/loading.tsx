// Skeleton shaped like the Overview, shown while the data loads.
const CSS = `@keyframes gn-shim{0%{background-position:-600px 0}100%{background-position:600px 0}}.gn-skel{background:linear-gradient(90deg,#171c25 0%,#1f2633 40%,#171c25 80%);background-size:1200px 100%;animation:gn-shim 1.5s linear infinite;border:1px solid #252c38;border-radius:12px}@media (prefers-reduced-motion:reduce){.gn-skel{animation:none}}`;

export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6" aria-busy="true">
      <style>{CSS}</style>
      <div className="gn-skel h-12 w-64" />
      <div className="gn-skel h-16" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="gn-skel h-28" />
        ))}
      </div>
      <div className="gn-skel h-48" />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="gn-skel h-72 xl:col-span-2" />
        <div className="gn-skel h-72" />
      </div>
    </div>
  );
}
