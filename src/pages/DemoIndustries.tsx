import { useEffect, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  DraftingCompass,
  GraduationCap,
  House,
  Scissors,
  Stethoscope,
} from "lucide-react";
import "./demoIndustries.css";

const industries = [
  {
    id: "education",
    title: "Education & Training",
    icon: GraduationCap,
    challenge:
      "Repetitive course, fee and admission enquiries that require staff attention.",
    help: "Answers course-related questions, captures prospective student details and schedules counselling sessions.",
    value: "More opportunities to convert enquiries into admissions.",
  },
  {
    id: "interior-design",
    title: "Interior Design",
    icon: DraftingCompass,
    challenge: "High-value project enquiries that require timely responses.",
    help: "Explains services, captures potential customer details and schedules design consultations.",
    value: "Fewer missed project opportunities.",
  },
  {
    id: "clinics",
    title: "Clinics & Wellness Centres",
    icon: Stethoscope,
    challenge:
      "Busy reception staff handling frequent customer enquiries and appointments.",
    help: "Shares service information, checks provider availability, books, reschedules and cancels appointments.",
    value: "Reduced front-desk workload and simpler appointment management.",
  },
  {
    id: "real-estate",
    title: "Real Estate",
    icon: House,
    challenge:
      "Frequent property enquiries and potential buyers requiring timely attention.",
    help: "Answers questions using available property information, captures buyer details and schedules site visits.",
    value: "More opportunities to engage potential buyers.",
  },
  {
    id: "professional-services",
    title: "Professional Services",
    icon: BriefcaseBusiness,
    challenge:
      "Professionals unable to respond to enquiries while working with existing clients.",
    help: "Explains services, answers common questions, captures leads and schedules consultations.",
    value:
      "Stay accessible to potential clients without interrupting ongoing work.",
  },
  {
    id: "salons",
    title: "Salons & Spas",
    icon: Scissors,
    challenge:
      "Frequent pricing, service and availability enquiries during busy hours.",
    help: "Shares service details and pricing, checks staff availability and manages bookings.",
    value: "Simpler bookings with fewer staff interruptions.",
  },
] as const;

const sections = [
  { key: "challenge", title: "The Challenge" },
  { key: "help", title: "How Assistly Helps" },
  { key: "value", title: "Business Value" },
] as const;

type Industry = (typeof industries)[number];

export default function DemoIndustries() {
  const [selection, setSelection] = useState<{
    industry: Industry;
    open: boolean;
  }>({
    industry: industries[0],
    open: false,
  });
  const panel = useRef<HTMLDivElement>(null);
  const { industry, open } = selection;

  useEffect(() => {
    const details = panel.current;
    if (!open || !details || !window.matchMedia("(max-width: 639px)").matches)
      return;
    if (details.getBoundingClientRect().top < window.innerHeight - 120) return;

    details.focus({ preventScroll: true });
    details.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [industry, open]);

  return (
    <section
      className="demo-industries"
      aria-labelledby="demo-industries-heading"
    >
      <div className="demo-width">
        <div className="demo-section-heading">
          <h2 id="demo-industries-heading">Industry Use Cases</h2>
        </div>

        <ul className="demo-industry-cards">
          {industries.map((item) => {
            const Icon = item.icon;
            const selected = open && industry.id === item.id;
            return (
              <li key={item.id}>
                <button
                  className="demo-industry-card"
                  id={`demo-industry-${item.id}`}
                  type="button"
                  aria-expanded={selected}
                  aria-controls="demo-industry-details"
                  onClick={() =>
                    setSelection({ industry: item, open: !selected })
                  }
                >
                  <Icon aria-hidden="true" />
                  <span>{item.title}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="demo-industry-reveal" data-open={open} inert={!open}>
          <div className="demo-industry-reveal-inner">
            <div
              className="demo-industry-details"
              id="demo-industry-details"
              ref={panel}
              role="region"
              aria-label={industry.title}
              tabIndex={-1}
              onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                setSelection({ industry, open: false });
                document
                  .getElementById(`demo-industry-${industry.id}`)
                  ?.focus();
              }}
            >
              <div className="demo-industry-detail-grid" key={industry.id}>
                {sections.map(({ key, title }) => (
                  <div key={key}>
                    <h3>{title}</h3>
                    <p>{industry[key]}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="demo-industry-beyond">
          <h3>
            Different businesses. Different needs. One adaptable platform.
          </h3>
          <p>
            Assistly isn't limited to these industries. It can be configured
            around your business knowledge, services, availability and customer
            interaction needs.
          </p>
        </div>
      </div>
    </section>
  );
}
