import Link from "next/link";
import { ArrowBigRight } from "lucide-react";

export function DiscoverPlaceholder() {
  return (
    <section className="flex min-h-[78vh] flex-col items-center justify-center bg-[#F8F7F4] px-6 py-16 text-center">
      <style>{`
        @keyframes blueprintCollapseRoof {
          0%, 14%, 52%, 100% { transform: translate(0px, 0px); opacity: 1; }
          26%, 34% { transform: translate(0px, -18px); opacity: 0.92; }
          68%, 74% { transform: translate(0px, 8px); opacity: 0.85; }
        }

        @keyframes blueprintCollapseLeft {
          0%, 20%, 64%, 100% { transform: translate(0px, 0px); }
          32%, 40% { transform: translate(-12px, -6px); }
          80%, 86% { transform: translate(6px, 4px); }
        }

        @keyframes blueprintCollapseRight {
          0%, 10%, 46%, 100% { transform: translate(0px, 0px); }
          22%, 29% { transform: translate(14px, -8px); }
          60%, 66% { transform: translate(-5px, 3px); }
        }

        @keyframes blueprintCollapseBase {
          0%, 28%, 70%, 100% { transform: translate(0px, 0px); opacity: 1; }
          40%, 48% { transform: translate(0px, 12px); opacity: 0.78; }
        }

        @keyframes blueprintFloatFrame {
          0%, 18%, 62%, 100% { transform: translate(0px, 0px); opacity: 0.6; }
          35%, 44% { transform: translate(10px, -12px); opacity: 0.95; }
          78%, 85% { transform: translate(-6px, 8px); opacity: 0.35; }
        }

        @keyframes thenjiwePulseRing {
          0%, 100% { transform: scale(1); opacity: 0.55; }
          35% { transform: scale(1.18); opacity: 0.25; }
          55% { transform: scale(0.92); opacity: 0.7; }
          80% { transform: scale(1.08); opacity: 0.4; }
        }

        .anim-roof {
          animation: blueprintCollapseRoof 9.7s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .anim-left-wall {
          animation: blueprintCollapseLeft 11.3s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .anim-right-wall {
          animation: blueprintCollapseRight 8.9s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .anim-base {
          animation: blueprintCollapseBase 13.1s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .anim-float {
          animation: blueprintFloatFrame 7.3s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .anim-ring {
          transform-box: fill-box;
          transform-origin: center;
          animation: thenjiwePulseRing 5.4s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .anim-roof,
          .anim-left-wall,
          .anim-right-wall,
          .anim-base,
          .anim-float,
          .anim-ring {
            animation: none;
          }
        }
      `}</style>

      <svg
        width="440"
        height="340"
        viewBox="0 0 440 340"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mb-6 w-full max-w-[440px] overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="thenjiweGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#C86D51" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#C86D51" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#C86D51" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outer Grid & Construction Projection Lines (Static Anchor) */}
        <path
          d="M220 310L60 218M220 310L380 218M82 216V140M358 216V160M220 40V136"
          stroke="#71717A"
          strokeWidth="0.7"
          strokeDasharray="3 4"
          strokeOpacity="0.45"
        />

        {/* Layer 1: Isometric Floorplan Base Platform */}
        <g className="anim-base">
          <path
            d="M220 296L82 216L220 136L358 216L220 296Z"
            fill="#FFFFFF"
            fillOpacity="0.5"
            stroke="#18181B"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M151 176L289 256M289 176L151 256"
            stroke="#71717A"
            strokeWidth="0.75"
            strokeOpacity="0.3"
          />
          <path
            d="M110 216L220 152L330 216L220 280L110 216Z"
            stroke="#18181B"
            strokeWidth="1"
            strokeOpacity="0.55"
          />
          <path
            d="M170 250L220 221L268 249"
            stroke="#18181B"
            strokeWidth="1"
            strokeOpacity="0.6"
          />
          <path
            d="M138 232C146 226 154 226 162 232"
            stroke="#71717A"
            strokeWidth="0.85"
            strokeDasharray="2 2"
          />
        </g>

        {/* Layer 2: Left Gable Wall */}
        <g className="anim-left-wall">
          <path
            d="M138 208V128L182 94L226 146V226L138 175Z"
            fill="#F8F7F4"
            fillOpacity="0.88"
            stroke="#18181B"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M150 138L168 148V168L150 158V138Z"
            fill="#FFFFFF"
            stroke="#18181B"
            strokeWidth="1.1"
          />
          <path
            d="M150 172L168 182V202L150 192V172Z"
            fill="#FFFFFF"
            stroke="#18181B"
            strokeWidth="1.1"
          />
        </g>

        {/* Layer 3: Right Cutaway Interior Wall */}
        <g className="anim-right-wall">
          <path
            d="M226 226V146L302 102V182L226 226Z"
            fill="#FFFFFF"
            fillOpacity="0.45"
            stroke="#18181B"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M182 162L258 118L302 144L226 188L182 162Z"
            fill="#F8F7F4"
            fillOpacity="0.6"
            stroke="#18181B"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          <path
            d="M268 178L290 165V188L268 201V178Z"
            fill="#FFFFFF"
            stroke="#18181B"
            strokeWidth="1.1"
          />
        </g>

        {/* Layer 4: Pitched Roof */}
        <g className="anim-roof">
          <path
            d="M182 94L258 50L314 108L238 152L182 94Z"
            fill="#FFFFFF"
            fillOpacity="0.72"
            stroke="#18181B"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M126 132L182 86L258 42L258 50L182 94L126 132Z"
            fill="#F8F7F4"
            stroke="#18181B"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>

        {/* Layer 5: Floating Elevation Reference Frames */}
        <g className="anim-float">
          <path
            d="M324 148L354 130V162L324 180V148Z"
            stroke="#71717A"
            strokeWidth="0.9"
            strokeOpacity="0.6"
          />
          <path
            d="M204 62L224 50L244 62L224 74L204 62Z"
            stroke="#71717A"
            strokeWidth="0.9"
            strokeOpacity="0.6"
          />
        </g>

        {/* Thenjiwe Glowing Concentric Focal Point */}
        <circle cx="220" cy="176" r="54" fill="url(#thenjiweGlow)" />
        <circle
          cx="220"
          cy="176"
          r="38"
          stroke="#C86D51"
          strokeWidth="0.9"
          strokeDasharray="3 3"
          className="anim-ring"
        />
        <circle
          cx="220"
          cy="176"
          r="24"
          stroke="#C86D51"
          strokeWidth="1.1"
          strokeOpacity="0.65"
        />
        <circle cx="220" cy="176" r="14" fill="#C86D51" fillOpacity="0.22" />
        <circle cx="220" cy="176" r="6.5" fill="#C86D51" />
      </svg>

      {/* Eyebrow */}
      <span className="mb-3 font-mono text-xs tracking-widest text-[#C86D51] uppercase">
        Discover Properties · Early Access
      </span>

      {/* Headline */}
      <h1 className="mb-4 max-w-lg text-3xl font-bold tracking-tight text-[#18181B] sm:text-4xl">
        We’re replacing the search grid with a conversation.
      </h1>

      {/* Supporting Copy */}
      <p className="mb-8 max-w-md text-sm leading-relaxed text-[#71717A] sm:text-base">
        The live property discovery layer is currently being prepared for our evaluation cohort. In the meantime, ask Thenjiwe how it works or reserve your spot early.
      </p>

      {/* Actions */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <a
          href="/about"
          className="rounded-full bg-[#C86D51] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#b55e44]"
        >
          Chat to Thenjiwe <ArrowBigRight size={24} className="ml-2 inline" />
        </a>
        <a
          href="/#early-access"
          className="rounded-full border border-[#18181B]/20 bg-white px-6 py-3 text-sm font-medium text-[#18181B] transition hover:border-[#18181B]"
        >
          Join Early Access
        </a>
      </div>
    </section>
  );
}