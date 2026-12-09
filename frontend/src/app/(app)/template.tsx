const CSS = `
@keyframes gn-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.gn-page>div>*{animation:gn-rise .6s cubic-bezier(.16,1,.3,1) both}
.gn-page>div>*:nth-child(2){animation-delay:.05s}
.gn-page>div>*:nth-child(3){animation-delay:.1s}
.gn-page>div>*:nth-child(4){animation-delay:.15s}
.gn-page>div>*:nth-child(5){animation-delay:.2s}
.gn-page>div>*:nth-child(6){animation-delay:.25s}
.gn-page>div>*:nth-child(7){animation-delay:.3s}
.gn-page>div>*:nth-child(8){animation-delay:.35s}
.gn-page>div>*:nth-child(n+9){animation-delay:.4s}
.gn-page table thead tr{background:rgba(29,35,48,.4)}
.gn-page table th{font-weight:500;color:#9aa4b2;white-space:nowrap}
.gn-page table tbody tr{transition:background-color .15s ease,box-shadow .15s ease}
.gn-page table tbody tr:hover{background:rgba(229,169,61,.05);box-shadow:inset 2px 0 0 #e5a93d}
.gn-page input[type=date]{color-scheme:dark}
.gn-page input:not([type=checkbox]):not([type=radio]),.gn-page select,.gn-page textarea{border-radius:8px;transition:border-color .15s ease,box-shadow .15s ease}
.gn-page input:not([type=checkbox]):not([type=radio]):focus,.gn-page select:focus,.gn-page textarea:focus{outline:none;border-color:#e5a93d;box-shadow:0 0 0 3px rgba(229,169,61,.18)}
.gn-page button:not(:disabled),.gn-page summary{cursor:pointer}
@media (prefers-reduced-motion:reduce){.gn-page>div>*{animation:none}}
`;

export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <div className="gn-page">
      <style>{CSS}</style>
      {children}
    </div>
  );
}
