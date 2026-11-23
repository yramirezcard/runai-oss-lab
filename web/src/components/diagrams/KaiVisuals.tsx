"use client";

import React, { useState, useEffect, useRef, useId, createContext, useContext } from "react";

// Adapted from kai-scheduler-101; see KaiVisuals.LICENSE.
const ArrowContext = createContext("arrow");

/* ──────────────────────────── shared primitives ──────────────────────────── */

function Box({
  x,
  y,
  w,
  h,
  label,
  sub,
  tone = "pink",
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  tone?: "pink" | "teal" | "gold";
}) {
  const stroke =
    tone === "teal"
      ? "var(--color-accent)"
      : tone === "gold"
      ? "#f59e0b"
      : "var(--color-kai)";
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={8}
        fill="var(--color-panel)"
        stroke={stroke}
        strokeWidth="1.6"
      />
      <text
        x={x + w / 2}
        y={y + 26}
        textAnchor="middle"
        fontSize="13"
        fontWeight="700"
        fill="var(--color-fg)"
      >
        {label}
      </text>
      {sub && (
        <text
          x={x + w / 2}
          y={y + 46}
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--color-fg-mut)"
        >
          {sub}
        </text>
      )}
    </g>
  );
}

function Arrow({
  x1,
  y1,
  x2,
  y2,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}) {
  return (
    <path
      d={`M ${x1} ${y1} L ${x2} ${y2}`}
      stroke="var(--color-fg-mut)"
      strokeWidth="1.6"
      markerEnd={`url(#${useContext(ArrowContext)})`}
    />
  );
}

function MovingDot({
  path,
  color = "var(--color-kai-bright)",
  dur = "3s",
  delay = "0s",
}: {
  path: string;
  color?: string;
  dur?: string;
  delay?: string;
}) {
  return (
    <circle r="5" fill={color}>
      <animateMotion dur={dur} begin={delay} repeatCount="indefinite" path={path} />
    </circle>
  );
}

function Frame({
  children,
  title,
  h = 320,
  animated = true,
}: {
  children: React.ReactNode;
  title: string;
  h?: number;
  animated?: boolean;
}) {
  const arrowId = useId().replace(/:/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPaused(preference.matches);
    const update = () => setPaused(preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (paused) svg.current?.pauseAnimations();
    else svg.current?.unpauseAnimations();
  }, [paused]);
  return (
    <ArrowContext.Provider value={arrowId}>
    <figure data-paused={paused} className="my-6 overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-bg-2)]">
      <style>{`figure[data-paused="true"] svg * { animation-play-state: paused !important; }`}</style>
      <div className="overflow-x-auto">
      <svg ref={svg} className="min-w-[760px]" viewBox={`0 0 900 ${h}`} width="100%" role="img" aria-label={title}>
        <rect width="900" height={h} fill="var(--color-bg-2)" />
        <text x="24" y="34" fontSize="15" fontWeight="800" fill="var(--color-fg)">
          {title}
        </text>
        {children}
        <defs>
          <marker id={arrowId} markerWidth="9" markerHeight="9" refX="7" refY="3.2" orient="auto">
            <path d="M0,0 L8,3.2 L0,6.4 Z" fill="var(--color-fg-mut)" />
          </marker>
          <marker id={`${arrowId}-pink`} markerWidth="9" markerHeight="9" refX="7" refY="3.2" orient="auto">
            <path d="M0,0 L8,3.2 L0,6.4 Z" fill="var(--color-kai)" />
          </marker>
        </defs>
      </svg>
      </div>
      <figcaption className="not-prose flex items-center justify-between gap-4 border-t border-[var(--color-line)] px-4 py-2 text-xs text-[var(--color-fg-mut)]">
        <span>Conceptual example · compare with the live objects below</span>
        {animated && <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)} className="shrink-0 rounded border border-[var(--color-line-2)] px-3 py-1 text-[var(--color-fg)]">
          {paused ? "Play animation" : "Pause animation"}
        </button>}
      </figcaption>
    </figure>
    </ArrowContext.Provider>
  );
}

export function KaiArchitecture() {
  return (
    <Frame title="KAI Scheduler Control Plane — Component Flow" h={330} animated={false}>
      {/* Layer 0: workload input */}
      <Box x={20} y={108} w={130} h={70} label="Workload" sub="Pod / Job / Ray / Spark" tone="gold" />

      {/* Layer 1: admission + podgrouper */}
      <Box x={200} y={58} w={150} h={64} label="Admission" sub="queue defaults & validation" />
      <Box x={200} y={178} w={150} h={64} label="PodGrouper" sub="builds gang metadata" />

      {/* Layer 2: scheduler + queue controller */}
      <Box x={420} y={58} w={150} h={64} label="Scheduler" sub="cycle: alloc → preempt" />
      <Box x={420} y={178} w={150} h={64} label="QueueController" sub="hierarchy & quota" tone="teal" />

      {/* Layer 3: binder + reservation */}
      <Box x={640} y={58} w={150} h={64} label="Binder" sub="binds pod to selected node" />
      <Box x={640} y={178} w={150} h={64} label="Reservation" sub="GPU sharing accounting" tone="teal" />

      {/* Operator at top */}
      <Box x={340} y={262} w={220} h={52} label="Operator" sub="reconciles Config & Shards" tone="gold" />

      {/* Arrows */}
      <Arrow x1={150} y1={133} x2={200} y2={88} />
      <Arrow x1={150} y1={148} x2={200} y2={208} />
      <Arrow x1={350} y1={90} x2={420} y2={90} />
      <Arrow x1={350} y1={210} x2={420} y2={210} />
      <Arrow x1={570} y1={90} x2={640} y2={90} />
      <Arrow x1={715} y1={122} x2={715} y2={178} />

    </Frame>
  );
}

export function QueueHierarchy() {
  return (
    <Frame title="Three-Layer Queue Hierarchy — Quota and Limits at Every Level" h={420}>
      {/* Layer 1: org root */}
      <Box x={310} y={50} w={280} h={72} label="ai-org" sub="Q: 16 GPUs· L: 24 GPUs" />

      {/* Layer 2: departments */}
      {/* foundation-models: has children → teal (intermediate) */}
      <Box x={75} y={166} w={250} h={72} label="foundation-models" sub="Q: 12 GPUs· L: 20 GPUs· P: 90" tone="teal" />
      {/* applied-ai: no children → gold (leaf) */}
      <Box x={575} y={166} w={250} h={72} label="applied-ai" sub="Q: 4 GPUs· L: 12 GPUs· P: 70  " tone="gold" />

      {/* Layer 3: leaf teams */}
      <Box x={30} y={290} w={210} h={72} label="fm-training" sub="Q: 8 GPUs· L: 16 GPUs· P: 80" tone="gold" />
      <Box x={265} y={290} w={210} h={72} label="fm-evaluation" sub="Q: 4 GPUs· L: 8 GPUs· P: 60" tone="gold" />

      {/* Arrows */}
      <Arrow x1={450} y1={122} x2={200} y2={166} />
      <Arrow x1={450} y1={122} x2={700} y2={166} />
      <Arrow x1={200} y1={238} x2={135} y2={290} />
      <Arrow x1={200} y1={238} x2={370} y2={290} />

      {/* Animated quota-flow dots */}
      {/* path: org → foundation-models → fm-training */}
      <MovingDot
        path="M 450 122 C 370 148 270 160 200 166 C 175 205 155 250 135 290"
        dur="4.5s"
        delay="0s"
      />
      {/* path: org → foundation-models → fm-evaluation */}
      <MovingDot
        path="M 450 122 C 370 148 270 160 200 166 C 215 205 295 255 370 290"
        color="var(--color-accent-bright)"
        dur="4.5s"
        delay="1.2s"
      />
      {/* path: org → applied-ai (leaf, stops here) */}
      <MovingDot
        path="M 450 122 C 535 145 645 160 700 166"
        color="#f59e0b"
        dur="3s"
        delay="0.6s"
      />

      {/* Legend */}
      <rect x={30} y={378} width={840} height={32} rx={5} fill="var(--color-panel)" stroke="var(--color-line-2)" />
      <text x={46} y={393} fontSize="10.5" fill="var(--color-fg-mut)">
        Q = quota (guaranteed) · L = limit (burst ceiling) · P = queue priority · Gold = leaf queue (accepts workloads) · Teal = intermediate (has children)
      </text>
      <text x={46} y={407} fontSize="10.5" fill="var(--color-fg-mut)">
        applied-ai is a leaf at Layer 2 — it has no child queues and accepts workloads directly.
      </text>
    </Frame>
  );
}

export function ReclaimAnimation() {
  const gpu = (
    key: string,
    fill: string,
    stroke: string,
    label = "GPU",
  ) => (
    <g key={key}>
      <rect width={40} height={30} rx={3} fill={fill} stroke={stroke} strokeWidth="1.5" />
      <text x={20} y={19} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">{label}</text>
    </g>
  );

  const queueBox = (
    x: number,
    y: number,
    title: string,
    sub: string,
    titleFill: string,
  ) => (
    <g>
      <rect x={x} y={y} width={270} height={180} rx={7} fill="color-mix(in srgb, var(--color-panel) 92%, white)" stroke="var(--color-line-2)" strokeWidth="1.5" />
      <text x={x + 135} y={y + 25} textAnchor="middle" fontSize="13" fontWeight="800" fill={titleFill}>{title}</text>
      <text x={x + 135} y={y + 43} textAnchor="middle" fontSize="10" fill="var(--color-fg-mut)">{sub}</text>
      <text x={x + 18} y={y + 65} fontSize="9.5" fill="var(--color-fg-mut)">Quota</text>
      <rect x={x + 18} y={y + 73} width={220} height={38} rx={5} fill="color-mix(in srgb, var(--color-fg) 5%, transparent)" stroke="var(--color-line)" />
      <text x={x + 18} y={y + 130} fontSize="9.5" fill="var(--color-fg-mut)">Over-quota</text>
      <rect x={x + 18} y={y + 138} width={220} height={36} rx={5} fill="color-mix(in srgb, var(--color-fg) 5%, transparent)" stroke="var(--color-line)" />
    </g>
  );

  return (
    <Frame title="Reclaim Between Queues" h={430}>
      <style>{`
        .rq-title { font-size: 12px; font-weight: 800; fill: var(--color-fg); text-anchor: middle; }
        .rq-note { font-size: 10.5px; fill: var(--color-fg-mut); text-anchor: middle; }
        .rq-pool { fill: color-mix(in srgb, var(--color-panel) 84%, white); stroke: var(--color-line-2); stroke-width: 1.5; rx: 6; }
        .rq-phase-a { animation: rq-phase-a 12s ease-in-out infinite; }
        .rq-phase-b { animation: rq-phase-b 12s ease-in-out infinite; }
        .rq-move-1 { animation: rq-move-1 12s ease-in-out infinite; }
        .rq-move-2 { animation: rq-move-2 12s ease-in-out infinite; }
        .rq-move-3 { animation: rq-move-3 12s ease-in-out infinite; }
        .rq-move-4 { animation: rq-move-4 12s ease-in-out infinite; }
        @keyframes rq-phase-a { 0%,30%{opacity:1} 42%,72%{opacity:0} 84%,100%{opacity:1} }
        @keyframes rq-phase-b { 0%,30%{opacity:0} 42%,72%{opacity:1} 84%,100%{opacity:0} }
        @keyframes rq-move-1 { 0%,28%{transform:translate(208px,337px)} 46%,74%{transform:translate(518px,272px)} 92%,100%{transform:translate(208px,337px)} }
        @keyframes rq-move-2 { 0%,30%{transform:translate(260px,337px)} 48%,74%{transform:translate(570px,272px)} 92%,100%{transform:translate(260px,337px)} }
        @keyframes rq-move-3 { 0%,32%{transform:translate(312px,337px)} 50%,74%{transform:translate(622px,272px)} 92%,100%{transform:translate(312px,337px)} }
        @keyframes rq-move-4 { 0%,34%{transform:translate(364px,337px)} 52%,74%{transform:translate(674px,272px)} 92%,100%{transform:translate(364px,337px)} }
      `}</style>

      <text x="450" y="46" className="rq-title">Resource Pool (8 GPUs)</text>
      <rect x="270" y="52" width="360" height="74" className="rq-pool" />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={`pool-${i}`} transform={`translate(${282 + i * 43},75)`}>
          {gpu(`pool-${i}`, "#888", "#666")}
        </g>
      ))}

      <g className="rq-phase-a">
        <text x="450" y="154" className="rq-title">Phase 1: Idle quota is borrowed</text>
        <text x="450" y="171" className="rq-note">reclaim-low uses 8G: 4G protected quota + 4G borrowed over-quota; reclaim-high has 0G</text>
      </g>
      <g className="rq-phase-b">
        <text x="450" y="154" className="rq-title">Phase 2: Reclaim restores the guarantee</text>
        <text x="450" y="171" className="rq-note">only preemptible over-quota GPUs move; reclaim-low keeps quota while reclaim-high reaches quota</text>
      </g>

      {queueBox(
        190,
        195,
        "reclaim-low",
        "quota 4G · borrowed up to 8G",
        "#c0842a",
      )}
      {queueBox(
        500,
        195,
        "reclaim-high",
        "quota 4G · below quota",
        "#3a6ac0",
      )}

      {Array.from({ length: 4 }, (_, i) => (
        <g key={`low-quota-${i}`} transform={`translate(${208 + i * 52},272)`}>
          {gpu(`low-quota-${i}`, "#e8a84a", "#c0842a")}
        </g>
      ))}

      {["rq-move-1", "rq-move-2", "rq-move-3", "rq-move-4"].map((className, i) => (
        <g key={className} className={className}>
          {gpu(`moving-${i}`, "#e8706a", "#c0403a")}
        </g>
      ))}

      <line x1="430" y1="352" x2="498" y2="310" stroke="var(--color-kai)" strokeWidth="1.7" markerEnd="url(#arrow-pink)" />
      <text x="466" y="332" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--color-kai)">reclaim</text>

      <rect x="85" y="395" width="730" height="22" rx="6" fill="color-mix(in srgb, #e8706a 14%, transparent)" stroke="#c0403a" />
      <text x="450" y="410" className="rq-note" fill="#c0403a">Protected quota GPUs stay in reclaim-low; only borrowed over-quota GPUs can move.</text>
    </Frame>
  );
}

export function PriorityClassDiagram() {
  const classes = [
    { name: "train", value: 50, tone: "gold" as const, note: "preemptible" },
    { name: "build-preemptible", value: 75, tone: "gold" as const, note: "preemptible" },
    { name: "build", value: 100, tone: "teal" as const, note: "non-preemptible ≥100" },
    { name: "inference", value: 125, tone: "pink" as const, note: "non-preemptible ≥100" },
  ];
  return (
    <Frame title="Four KAI Priority Classes — The ≥100 Non-Preemptible Line" h={300}>
      {/* priority axis */}
      <line x1={80} y1={260} x2={780} y2={260} stroke="var(--color-fg-mut)" strokeWidth="1.5" />
      <text x={80} y={280} fontSize="11" fill="var(--color-fg-mut)">lower priority →</text>
      <text x={680} y={280} fontSize="11" fill="var(--color-fg-mut)">higher priority</text>

      {classes.map((c, i) => {
        const x = 90 + i * 180;
        const barH = 44 + i * 28;
        const stroke = c.tone === "teal" ? "var(--color-accent)" : c.tone === "gold" ? "#f59e0b" : "var(--color-kai)";
        return (
          <g key={c.name}>
            <rect x={x} y={260 - barH} width={140} height={barH} rx={4}
              fill={`color-mix(in srgb, ${stroke} 25%, transparent)`}
              stroke={stroke} strokeWidth="1.5">
              <animate attributeName="opacity" values="0.35;1;0.35" dur="4s" begin={`${i}s`} repeatCount="indefinite" />
            </rect>
            <text x={x + 70} y={260 - barH - 8} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--color-fg)">{c.name}</text>
            <text x={x + 70} y={260 - barH + 20} textAnchor="middle" fontSize="13" fontWeight="800" fill={stroke}>{c.value}</text>
            <text x={x + 70} y={260 - barH + 38} textAnchor="middle" fontSize="10" fill="var(--color-fg-mut)">{c.note}</text>
          </g>
        );
      })}

      {/* non-preemptible threshold line */}
      <line x1={448} y1={84} x2={448} y2={260} stroke="var(--color-kai)" strokeWidth="2" strokeDasharray="6 4" />
      <text x={454} y={78} fontSize="11" fontWeight="700" fill="var(--color-kai)">≥100: non-preemptible</text>
      <text x={454} y={93} fontSize="10" fill="var(--color-fg-mut)">(in-quota resources only)</text>
    </Frame>
  );
}

export function PreemptionAnimation() {
  return (
    <Frame title="Intra-Queue Preemption" h={360}>
      <style>{`
        .ip-title { font-size: 13px; font-weight: 800; fill: var(--color-fg); text-anchor: middle; }
        .ip-sub { font-size: 10px; fill: var(--color-fg-mut); text-anchor: middle; }
        .ip-small { font-size: 9.5px; fill: var(--color-fg-mut); text-anchor: middle; }
        .ip-train { fill: color-mix(in srgb, #94a3b8 42%, transparent); stroke: #64748b; }
        .ip-wait-1 { animation: ip-wait-1 14s ease-in-out infinite; }
        .ip-wait-2 { animation: ip-wait-2 14s ease-in-out infinite; }
        .ip-train-out { animation: ip-train-out 14s ease-in-out infinite; }
        .ip-inf-in { animation: ip-inf-in 14s ease-in-out infinite; }
        .ip-backlog { animation: ip-backlog 14s ease-in-out infinite; }
        .ip-phase-a { animation: ip-phase-a 14s ease-in-out infinite; }
        .ip-phase-b { animation: ip-phase-b 14s ease-in-out infinite; }
        .ip-phase-c { animation: ip-phase-c 14s ease-in-out infinite; }
        @keyframes ip-wait-1 { 0%,8%{opacity:0;transform:translate(-55px,164px)} 18%,100%{opacity:1;transform:translate(222px,164px)} }
        @keyframes ip-wait-2 { 0%,18%{opacity:0;transform:translate(-55px,164px)} 30%,100%{opacity:1;transform:translate(90px,164px)} }
        @keyframes ip-train-out { 0%,52%{opacity:1;transform:translate(616px,154px)} 64%,82%{opacity:.35;transform:translate(354px,164px)} 92%,100%{opacity:1;transform:translate(616px,154px)} }
        @keyframes ip-inf-in { 0%,32%{opacity:0;transform:translate(-55px,164px)} 42%,52%{opacity:1;transform:translate(354px,164px)} 62%,82%{opacity:1;transform:translate(616px,154px)} 92%,100%{opacity:0;transform:translate(-55px,164px)} }
        @keyframes ip-backlog { 0%,52%{opacity:0} 64%,82%{opacity:1} 92%,100%{opacity:0} }
        @keyframes ip-phase-a { 0%,30%{opacity:1} 38%,100%{opacity:0} }
        @keyframes ip-phase-b { 0%,32%{opacity:0} 42%,54%{opacity:1} 64%,100%{opacity:0} }
        @keyframes ip-phase-c { 0%,56%{opacity:0} 66%,84%{opacity:1} 94%,100%{opacity:0} }
      `}</style>

      <line x1="96" y1="76" x2="486" y2="76" stroke="var(--color-fg-mut)" strokeWidth="1.4" markerEnd={`url(#${useContext(ArrowContext)})`} />
      <text x="95" y="70" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--color-fg-mut)">Back</text>
      <text x="505" y="80" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--color-fg-mut)">Front</text>

      <g className="ip-phase-a">
        <text x="450" y="330" className="ip-sub">train jobs are submitted first and wait in FIFO order because no GPU is free.</text>
      </g>
      <g className="ip-phase-b">
        <text x="450" y="330" className="ip-sub">inference is submitted third, but priority 125 moves it to the front of the queue.</text>
      </g>
      <g className="ip-phase-c">
        <text x="450" y="330" className="ip-sub">inference schedules by preempting only the running preemptible train; build stays protected.</text>
      </g>

      {/* Waiting queue */}
      <g className="ip-wait-2">
        <rect width="118" height="74" rx="5" className="ip-train" strokeDasharray="5 4" />
        <text x="59" y="26" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--color-fg-mut)">train</text>
        <text x="59" y="44" className="ip-small">(Priority: 50)</text>
        <text x="59" y="59" className="ip-small">Submitted: 2nd</text>
      </g>

      <g className="ip-wait-1">
        <rect width="118" height="74" rx="5" className="ip-train" strokeDasharray="5 4" />
        <text x="59" y="26" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--color-fg-mut)">train</text>
        <text x="59" y="44" className="ip-small">(Priority: 50)</text>
        <text x="59" y="59" className="ip-small">Submitted: 1st</text>
      </g>

      <g className="ip-inf-in">
        <rect width="124" height="74" rx="5" fill="var(--color-kai)" stroke="var(--color-kai-bright)" strokeWidth="1.5" />
        <text x="62" y="26" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff">inference</text>
        <text x="62" y="44" textAnchor="middle" fontSize="10" fill="#fff">(Priority: 125)</text>
        <text x="62" y="59" textAnchor="middle" fontSize="10" fill="#fff">Submitted: 3rd</text>
      </g>

      <g className="ip-backlog">
        <rect x="354" y="164" width="118" height="74" rx="5" className="ip-train" strokeDasharray="5 4" />
        <text x="413" y="190" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--color-fg-mut)">train</text>
        <text x="413" y="208" className="ip-small">(Priority: 50)</text>
        <text x="413" y="223" className="ip-small">Preempted</text>
      </g>

      {/* Running box */}
      <rect x="590" y="104" width="286" height="166" rx="6" fill="none" stroke="var(--color-line-2)" strokeDasharray="5 4" />
      <text x="733" y="126" className="ip-title">Running</text>

      <g className="ip-train-out">
        <rect width="118" height="74" rx="5" className="ip-train" />
        <text x="59" y="26" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--color-fg)">train</text>
        <text x="59" y="44" textAnchor="middle" fontSize="10" fill="var(--color-fg)">(Priority: 50)</text>
        <text x="59" y="59" textAnchor="middle" fontSize="10" fill="var(--color-fg)">Running</text>
      </g>

      <rect x="746" y="154" width="118" height="74" rx="5" fill="var(--color-kai)" stroke="var(--color-kai-bright)" strokeWidth="1.5" />
      <text x="805" y="180" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff">build</text>
      <text x="805" y="198" textAnchor="middle" fontSize="10" fill="#fff">(Priority: 100)</text>
      <text x="805" y="213" textAnchor="middle" fontSize="10" fill="#fff">Running</text>

      <text x="733" y="294" className="ip-sub">build is non-preemptible; train is the eligible victim.</text>
    </Frame>
  );
}

function SchedulingCycleConnector({ path, delay }: { path: string; delay: string }) {
  const arrowId = useContext(ArrowContext);
  return (
    <g>
      <path d={path} fill="none" stroke="var(--color-fg-mut)" strokeWidth="1.6" markerEnd={`url(#${arrowId})`} />
      <MovingDot path={path} dur="3s" delay={delay} />
    </g>
  );
}

export function SchedulingCycle() {
  const actions = [
    { name: "Allocate", detail: "Use available capacity", x: 60, y: 100, color: "var(--color-accent)" },
    { name: "Consolidate", detail: "Reduce fragmentation", x: 360, y: 100, color: "var(--color-accent)" },
    { name: "Reclaim", detail: "Recover across queues", x: 660, y: 100, color: "var(--color-kai)" },
    { name: "Preempt", detail: "Prioritize within a queue", x: 510, y: 300, color: "var(--color-kai)" },
    { name: "Stale gang eviction", detail: "Release stalled gang resources", x: 120, y: 300, color: "var(--color-kai)" },
  ];
  const paths = [
    "M 240 144 L 360 144",
    "M 540 144 L 660 144",
    "M 750 188 L 750 230 Q 750 250 730 250 L 620 250 Q 600 250 600 270 L 600 300",
    "M 510 344 L 300 344",
  ];
  return (
    <Frame title="KAI Scheduling Cycle — Five Ordered Actions" h={460}>
      <text x="60" y="69" fontSize="12" fill="var(--color-fg-mut)">
        Follow the numbered actions across, then down and back to the left.
      </text>

      {paths.map((path, i) => (
        <SchedulingCycleConnector key={path} path={path} delay={`${i * 0.7}s`} />
      ))}

      {actions.map((action, i) => (
        <g key={action.name}>
          <rect x={action.x} y={action.y} width="180" height="88" rx="10" fill="var(--color-panel)" stroke={action.color} strokeWidth="1.8" />
          <circle cx={action.x + 20} cy={action.y} r="13" fill="var(--color-bg-2)" stroke={action.color} strokeWidth="1.8" />
          <text x={action.x + 20} y={action.y + 4} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--color-fg)">{i + 1}</text>
          <text x={action.x + 90} y={action.y + 38} textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--color-fg)">{action.name}</text>
          <text x={action.x + 90} y={action.y + 62} textAnchor="middle" fontSize="10.5" fill="var(--color-fg-mut)">{action.detail}</text>
        </g>
      ))}

      <text x="60" y="431" fontSize="11" fill="var(--color-fg-mut)">
        Placement first; resource recovery follows. Consolidation relocates work only when it can be placed again.
      </text>
    </Frame>
  );
}

export function QueueBasicDiagram() {
  return (
    <Frame title="Queue Structure: Parent Controls, Leaves Accept Workloads" h={278}>
      {/* Parent policy constrains its children; limit is the total ceiling. */}
      <Box x={295} y={50} w={310} h={68} label="lab-teams" sub="quota 8 · limit 16 · parent queue" />

      {/* leaves */}
      <Box x={100} y={168} w={240} h={64} label="research" sub="leaf · quota 4 GPUs · priority 80" tone="teal" />
      <Box x={560} y={168} w={240} h={64} label="platform" sub="leaf · quota 4 GPUs · priority 60" tone="gold" />

      {/* arrows parent → leaves */}
      <Arrow x1={450} y1={118} x2={220} y2={168} />
      <Arrow x1={450} y1={118} x2={680} y2={168} />

      {/* animated quota flows */}
      <MovingDot path="M 450 118 C 360 145 275 155 220 168" dur="3.5s" />
      <MovingDot path="M 450 118 C 540 145 625 155 680 168" color="var(--color-accent-bright)" dur="3.5s" delay="0.9s" />

      <text x={40} y={272} fontSize="11" fill="var(--color-fg-mut)">
        Parent limit: 16 GPUs shared by the children. Quotas are guarantees; only leaves accept workloads.
      </text>
    </Frame>
  );
}


// Adapted from the reference workshop's gang animation to this lab's nine slots.
export function GangSchedulingAnimation() {
  const nodeXs = [40, 340, 640];
  const destinations = [
    { x: 95, y: 230 },
    { x: 395, y: 230 },
    { x: 695, y: 230 },
    { x: 695, y: 176 },
  ];
  return (
    <Frame title="Gang Scheduling — Four Workers Must Fit Together" h={440}>
      <style>{`
        .gs-note { font-size: 12px; fill: var(--color-fg); text-anchor: middle; }
        .gs-wait { animation: gs-wait 14s ease-in-out infinite; }
        .gs-release { animation: gs-release 14s ease-in-out infinite; }
        .gs-bind { animation: gs-bind 14s ease-in-out infinite; }
        .gs-occupant { animation: gs-occupant 14s ease-in-out infinite; }
        @keyframes gs-wait { 0%,32% {opacity:1} 38%,92% {opacity:0} 100% {opacity:1} }
        @keyframes gs-release { 0%,34% {opacity:0} 40%,58% {opacity:1} 64%,100% {opacity:0} }
        @keyframes gs-bind { 0%,62% {opacity:0} 70%,88% {opacity:1} 96%,100% {opacity:0} }
        @keyframes gs-occupant { 0%,34% {opacity:1} 44%,88% {opacity:0} 96%,100% {opacity:1} }
        ${destinations.map((to, i) => `
          .gs-worker-${i} { animation: gs-worker-${i} 14s ease-in-out infinite; }
          @keyframes gs-worker-${i} {
            0%,62% { transform:translate(${155 + i * 150}px,345px); }
            72%,88% { transform:translate(${to.x}px,${to.y}px); }
            98%,100% { transform:translate(${155 + i * 150}px,345px); }
          }
        `).join("\n")}
      `}</style>
      <text x="450" y="65" className="gs-note gs-wait">Only 3 slots free: all 4 gang workers remain Pending.</text>
      <text x="450" y="65" className="gs-note gs-release">An existing workload releases one GPU: 4 slots are now free.</text>
      <text x="450" y="65" className="gs-note gs-bind">The four-member minimum fits: admit the whole group.</text>
      {nodeXs.map((x, node) => (
        <g key={x}>
          <rect x={x} y="90" width="220" height="200" rx="8" fill="var(--color-panel)" stroke="var(--color-line-2)" />
          <text x={x + 110} y="112" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--color-fg)">Node {node + 1} · 3 GPU slots</text>
          {[0, 1, 2].map((row) => (
            <g key={row}>
              <rect x={x + 55} y={122 + row * 54} width="110" height="40" rx="5" fill="none" stroke="var(--color-line-2)" strokeDasharray="4 3" />
              <text x={x + 110} y={147 + row * 54} textAnchor="middle" fontSize="11" fill="var(--color-fg-mut)">free</text>
              {row < 2 && (
                <g className={node === 2 && row === 1 ? "gs-occupant" : undefined}>
                  <rect x={x + 55} y={122 + row * 54} width="110" height="40" rx="5" fill="var(--color-bg-2)" stroke="#f59e0b" />
                  <text x={x + 110} y={147 + row * 54} textAnchor="middle" fontSize="11" fill="var(--color-fg)">Existing work</text>
                </g>
              )}
            </g>
          ))}
        </g>
      ))}
      <rect x="130" y="310" width="640" height="88" rx="8" fill="none" stroke="var(--color-kai)" strokeDasharray="5 4" />
      <text x="450" y="331" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--color-kai-bright)">Waiting PodGroup · minMember: 4 · one GPU per worker</text>
      {destinations.map((_, i) => (
        <g key={i} className={`gs-worker-${i}`}>
          <rect width="110" height="40" rx="5" fill="var(--color-kai)" stroke="var(--color-kai-bright)" />
          <text x="55" y="25" textAnchor="middle" fontSize="12" fontWeight="700" fill="#111">Worker {i + 1}</text>
        </g>
      ))}
      <text x="450" y="423" textAnchor="middle" fontSize="11" fill="var(--color-fg-mut)">Gang admission avoids consuming GPUs with a partial group that cannot make progress.</text>
    </Frame>
  );
}
