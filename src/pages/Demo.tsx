import { lazy, Suspense, useState } from "react";
import { ArrowRight, ArrowUp, Play } from "lucide-react";
import { Link } from "react-router-dom";
import video from "../../assets/assistly-launch.mp4";
import mobileVideo from "../../assets/assistly-launch-mobile.mp4";
import { contactUrl } from "../demo/access";
import DemoFilm from "../demo/DemoFilm";
import DemoCapabilities from "./DemoCapabilities";
import { DemoHeroBackdrop, DemoWorkflow } from "./DemoHeroVisuals";
import DemoIndustries from "./DemoIndustries";
import "./demo.css";

const DemoWorkspace = lazy(() => import("./DemoWorkspace"));
type LiveDemo = false | "start" | "resume";

function HeroAccessLink({
  liveDemo,
  children,
}: {
  liveDemo: LiveDemo;
  children: string;
}) {
  const label = (
    <>
      {children}
      <Play size={17} aria-hidden="true" />
    </>
  );
  return liveDemo ? (
    <Link className="demo-cta" to="/demo/access">
      {label}
    </Link>
  ) : (
    <a
      className="demo-cta"
      href={contactUrl}
      aria-description="Contact Assistly to arrange live demo access."
    >
      {label}
    </a>
  );
}

function LiveDemoLink({
  state,
  children,
}: {
  state: Exclude<LiveDemo, false>;
  children: string;
}) {
  return (
    <Link className="demo-cta" to="/demo/access">
      {state === "resume" ? "Resume live demo" : children}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}

export default function Demo({ liveDemo }: { liveDemo: LiveDemo }) {
  const [source] = useState(() =>
    window.matchMedia?.("(max-width: 640px)").matches ? mobileVideo : video,
  );

  return (
    <div className="assistly-demo" id="demo-top">
      <a className="skip-link" href="#demo-main">
        Skip to content
      </a>
      <header className="demo-header">
        <div className="demo-width">
          <a
            className="brand demo-wordmark"
            href="#demo-top"
            aria-label="Assistly"
          >
            assistly<span className="brand-dot">.</span>
          </a>
          <nav className="demo-header-nav" aria-label="Product showcase">
            <a className="demo-nav-link" href="#demo-capabilities">
              Capabilities
            </a>
            <HeroAccessLink liveDemo={liveDemo}>Try live demo</HeroAccessLink>
          </nav>
        </div>
      </header>

      <main id="demo-main" tabIndex={-1}>
        <section className="demo-hero" aria-labelledby="demo-heading">
          <DemoHeroBackdrop />
          <div className="demo-width demo-hero-inner">
            <div className="demo-intro">
              <h1 id="demo-heading">
                AI that goes beyond <span>conversations.</span>
              </h1>
              <p className="demo-hero-lead">
                Understand customers. Take action. Connect your business.
              </p>
              <p className="demo-hero-description">
                Assistly is an AI-powered customer communication and action
                platform that helps businesses answer, assist, and manage
                interactions in one connected workspace.
              </p>
              <HeroAccessLink liveDemo={liveDemo}>
                Experience Assistly
              </HeroAccessLink>
            </div>
            <DemoWorkflow />
          </div>
        </section>

        <section
          className="demo-video-section"
          id="demo-video"
          aria-labelledby="demo-video-heading"
        >
          <div className="demo-width">
            <div className="demo-section-heading">
              <h2 id="demo-video-heading">See Assistly in action.</h2>
              <p>
                Discover how everyday conversations become real business
                outcomes.
              </p>
            </div>
            <figure
              className="demo-media"
              aria-label="Assistly product overview"
            >
              <DemoFilm src={source} />
            </figure>
          </div>
        </section>

        <DemoCapabilities />

        <DemoIndustries />

        <section
          className="demo-workspace"
          id="demo-workspace"
          aria-labelledby="demo-workspace-heading"
        >
          <div className="demo-width">
            <div className="demo-section-heading">
              <h2 id="demo-workspace-heading">
                Every interaction. <span>One connected workspace.</span>
              </h2>
              <p>
                See what customers asked, what Assistly did and where your team
                can pick up the conversation.
              </p>
            </div>
            <Suspense fallback={<div className="demo-workspace-placeholder" />}>
              <DemoWorkspace />
            </Suspense>
          </div>
        </section>

        <section
          className="demo-closing"
          aria-labelledby="demo-closing-heading"
        >
          <div className="demo-width">
            <h2 id="demo-closing-heading">
              Don’t just answer. <span>Assist.</span>
            </h2>
            <p>
              Experience an intelligent assistant built around your business.
            </p>
            {liveDemo ? (
              <LiveDemoLink state={liveDemo}>Start live demo</LiveDemoLink>
            ) : (
              <a className="demo-cta" href="#demo-capabilities">
                Explore capabilities <ArrowRight size={16} aria-hidden="true" />
              </a>
            )}
            <small>
              {liveDemo && "30-minute demo · Email verification required"}
            </small>
          </div>
        </section>
      </main>

      <footer className="demo-footer demo-width">
        <a
          className="brand demo-wordmark"
          href="#demo-top"
          aria-label="Assistly"
        >
          assistly<span className="brand-dot">.</span>
        </a>
        <a className="demo-text-link" href="#demo-top">
          Back to top <ArrowUp size={15} aria-hidden="true" />
        </a>
      </footer>
    </div>
  );
}
