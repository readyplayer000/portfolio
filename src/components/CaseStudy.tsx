import * as React from "react";
import { ArrowUpRight, Github, Play } from "lucide-react";
import { gsap, prefersCalm, travelTo } from "@/motion/engine";
import { reportSeal, type ProjectLook } from "@/motion/expressive";
import { BackingScene } from "@/components/Expressive";

export interface ProjectLink {
  url: string;
  label: string;
}

export interface Project {
  number: string;
  title: string;
  /** The badge shown beside the project in the pinned track. */
  look: ProjectLook;
  type: string;
  image: string;
  lead: string;
  narrative: string;
  problem: string;
  system: string;
  outcome: string;
  stack: string[];
  note: string;
  signal: string;
  source?: ProjectLink;
  demo?: ProjectLink;
}

interface CaseStudyProps {
  projects: Project[];
  selected: number;
  onSelect: (index: number) => void;
  logo: string;
}

export default function CaseStudy({ projects, selected, onSelect, logo }: CaseStudyProps) {
  const root = React.useRef<HTMLElement>(null);
  const tabs = React.useRef<HTMLDivElement>(null);
  const shown = React.useRef(selected);
  const sealFor = React.useRef<(index: number) => void>();

  React.useLayoutEffect(() => {
    sealFor.current ??= reportSeal(root.current!.querySelector<SVGSVGElement>("[data-scene=report]")!);
    sealFor.current(selected);
  }, [selected]);

  // The marker slides to the chosen tab, and stays under it when the tabs change width.
  React.useLayoutEffect(() => {
    const list = tabs.current!;
    const marker = list.querySelector(".detail-tab-marker");
    const place = (duration: number) => {
      const tab = list.querySelectorAll<HTMLElement>("[role=tab]")[selected];
      gsap.to(marker, { x: tab.offsetLeft, width: tab.offsetWidth, duration, ease: "power3.inOut", overwrite: true });
      return tab;
    };
    const tab = place(prefersCalm() ? 0 : 0.4);
    if (list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2, behavior: prefersCalm() ? "auto" : "smooth" });
    }
    const resized = new ResizeObserver(() => place(0));
    resized.observe(list);
    return () => resized.disconnect();
  }, [selected]);

  // The new report rises into place, but only when somebody is there to see it.
  React.useLayoutEffect(() => {
    if (shown.current === selected) return;
    shown.current = selected;
    const section = root.current!;
    const { top, bottom } = section.getBoundingClientRect();
    if (prefersCalm() || top > window.innerHeight || bottom < 0) return;

    const panel = section.querySelector(".detail-layout.is-active")!;
    const part = (selector: string) => panel.querySelectorAll(selector);
    const change = gsap
      .timeline({ defaults: { ease: "power3.out", duration: 0.55 } })
      .fromTo(part(".title-word"), { yPercent: 112, rotate: 3 }, { yPercent: 0, rotate: 0, duration: 0.85, ease: "power4.out" }, 0)
      .fromTo(part(".section-label, .detail-lead, .detail-narrative p"), { y: 22, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.07 }, 0.12)
      .fromTo(part(".detail-data > div"), { y: 22, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.07 }, 0.24)
      .fromTo(part(".detail-stack li, .detail-links > *"), { y: 12, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.035, duration: 0.4 }, 0.34)
      .fromTo(section.querySelector(".detail-index span"), { yPercent: 24, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8 }, 0.05);
    return () => {
      change.progress(1).kill();
    };
  }, [selected]);

  const moveBetweenTabs = (event: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (selected + step + projects.length) % projects.length;
    onSelect(next);
    tabs.current?.querySelectorAll<HTMLElement>("[role=tab]")[next].focus();
  };

  return (
    <section
      ref={root}
      className="project-detail light-section"
      id="case-study"
      aria-label="Project case studies"
      data-section="04 / CASE STUDY"
      data-group="work"
    >
      <div className="detail-rule">
        <span>ACTIVE CASE STUDY</span>
        <span>
          {projects[selected].number} / {String(projects.length).padStart(2, "0")}
        </span>
      </div>
      <div className="detail-tabs" role="tablist" aria-label="Select a project case study" ref={tabs} onKeyDown={moveBetweenTabs}>
        <i className="detail-tab-marker" aria-hidden="true" />
        {projects.map((project, i) => (
          <button
            role="tab"
            id={`case-tab-${project.number}`}
            aria-selected={selected === i}
            aria-controls={`case-panel-${project.number}`}
            tabIndex={selected === i ? 0 : -1}
            className={selected === i ? "is-active" : ""}
            onClick={() => onSelect(i)}
            key={project.title}
          >
            <b>{project.number}</b>
            <span>{project.title}</span>
          </button>
        ))}
      </div>
      <div className="field-report-seal" aria-hidden="true">
        <div className="seal-mark">
          <BackingScene name="report" />
          <img src={logo} alt="" />
        </div>
        <span>
          FIELD REPORT
          <br />
          SYSTEM REVIEW
        </span>
      </div>
      {/* All four reports share one grid cell, so switching never changes the length of the page. */}
      <div className="detail-panels">
        {projects.map((project, i) => (
          <div
            className={`detail-layout ${selected === i ? "is-active" : ""}`}
            role="tabpanel"
            id={`case-panel-${project.number}`}
            aria-labelledby={`case-tab-${project.number}`}
            key={project.title}
          >
            <div className="detail-title detail-reveal">
              <p className="section-label">{project.type.toUpperCase()}</p>
              <h2>
                <span className="title-clip">
                  <span className="title-word">{project.title}</span>
                </span>
              </h2>
              <p className="detail-lead">{project.lead}</p>
            </div>
            <div className="detail-narrative detail-reveal">
              <p>{project.narrative}</p>
            </div>
            <dl className="detail-data detail-reveal">
              <div>
                <dt>THE QUESTION</dt>
                <dd>{project.problem}</dd>
              </div>
              <div>
                <dt>THE SYSTEM</dt>
                <dd>{project.system}</dd>
              </div>
              <div>
                <dt>THE RESULT</dt>
                <dd>{project.outcome}</dd>
              </div>
            </dl>
            <div className="detail-stack detail-reveal">
              <span>WORKING STACK</span>
              <ul>
                {project.stack.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <div className="detail-links">
                {project.source && (
                  <a className="detail-source" href={project.source.url} target="_blank" rel="noreferrer">
                    <Github size={15} />
                    {project.source.label}
                    <ArrowUpRight size={14} />
                  </a>
                )}
                {project.demo && (
                  <a className="detail-source" href={project.demo.url} target="_blank" rel="noreferrer">
                    <Play size={14} />
                    {project.demo.label}
                    <ArrowUpRight size={14} />
                  </a>
                )}
                <button onClick={() => travelTo("contact")}>
                  Discuss this work <ArrowUpRight size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="detail-index" aria-hidden="true">
        <span>{projects[selected].number}</span>
      </div>
    </section>
  );
}
