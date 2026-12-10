import {
  ArrowRight,
  Check,
  Layers3,
  MessageCircle,
  Sparkles,
} from "lucide-react";

export function DemoHeroBackdrop() {
  return (
    <svg
      className="demo-hero-backdrop"
      viewBox="0 0 1448 1017"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <filter id="demo-hero-edge-softness">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <linearGradient
          id="demo-hero-upper-fill"
          x1="0.28"
          y1="0"
          x2="0.92"
          y2="1"
        >
          <stop stopColor="#f8eae0" stopOpacity=".67" />
          <stop offset=".66" stopColor="#edc3aa" stopOpacity=".33" />
          <stop offset="1" stopColor="#dba78c" stopOpacity=".2" />
        </linearGradient>
        <linearGradient id="demo-hero-upper-line" x1="0" y1="0" x2="1" y2=".6">
          <stop offset=".16" stopColor="#ca7d58" stopOpacity="0" />
          <stop offset=".47" stopColor="#d18b6a" stopOpacity=".38" />
          <stop offset=".83" stopColor="#b85434" stopOpacity=".84" />
          <stop offset="1" stopColor="#c57252" stopOpacity=".59" />
        </linearGradient>
        <linearGradient id="demo-hero-lower-fill" x1="0" y1=".3" x2="1" y2="1">
          <stop stopColor="#efcbb6" stopOpacity=".42" />
          <stop offset="1" stopColor="#faefe7" stopOpacity=".08" />
        </linearGradient>
        <linearGradient id="demo-hero-lower-line">
          <stop stopColor="#b85a38" stopOpacity=".83" />
          <stop offset=".46" stopColor="#d18c6e" stopOpacity=".42" />
          <stop offset="1" stopColor="#d18c6e" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="demo-hero-right-fill" cx=".92" cy=".84" r=".93">
          <stop stopColor="#d99776" stopOpacity=".66" />
          <stop offset=".57" stopColor="#e8b49a" stopOpacity=".62" />
          <stop offset="1" stopColor="#f4dbc9" stopOpacity=".18" />
        </radialGradient>
      </defs>
      <path
        d="M895 0H1448V304C1310 151 1047 155 895 0Z"
        fill="url(#demo-hero-upper-fill)"
      />
      <path
        d="M895 0C1047 155 1310 151 1448 304"
        fill="none"
        stroke="url(#demo-hero-upper-line)"
        vectorEffect="non-scaling-stroke"
        strokeWidth="1.6"
      />
      <path
        d="M0 769C130 811 204 927 241 1017H0Z"
        fill="url(#demo-hero-lower-fill)"
        opacity=".57"
      />
      <path
        d="M0 816C185 849 276 992 490 1041H0Z"
        fill="url(#demo-hero-lower-fill)"
      />
      <path
        d="M0 816C185 849 276 992 490 1041"
        fill="none"
        stroke="url(#demo-hero-lower-line)"
        vectorEffect="non-scaling-stroke"
        strokeWidth="1.6"
      />
      <path
        d="M1448 728C1347 780 1235 870 1177 1017H1448Z"
        fill="url(#demo-hero-right-fill)"
        filter="url(#demo-hero-edge-softness)"
      />
    </svg>
  );
}

const outcomes = [
  "Request answered",
  "Action completed",
  "Interaction managed",
];

export function DemoWorkflow() {
  return (
    <div
      className="demo-workflow"
      role="group"
      aria-label="How Assistly handles a customer request"
    >
      <div className="demo-flow-card demo-flow-request">
        <div className="demo-flow-title">
          <MessageCircle aria-hidden="true" />
          <span>Customer request</span>
        </div>
        <div className="demo-flow-message" aria-hidden="true">
          <span />
          <span />
        </div>
      </div>
      <ArrowRight className="demo-flow-arrow" aria-hidden="true" />
      <div className="demo-flow-assistly">
        <Sparkles aria-hidden="true" />
        <span className="brand demo-wordmark">
          assistly<span className="brand-dot">.</span>
        </span>
      </div>
      <ArrowRight className="demo-flow-arrow" aria-hidden="true" />
      <div className="demo-flow-card demo-flow-outcome">
        <div className="demo-flow-title">
          <Layers3 aria-hidden="true" />
          <span>Business outcome / Workspace</span>
        </div>
        <ul>
          {outcomes.map((outcome) => (
            <li key={outcome}>
              <Check aria-hidden="true" />
              {outcome}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
