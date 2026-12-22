import * as React from "react";
import { X } from "lucide-react";
import { gsap, prefersCalm, travelTo } from "@/motion/engine";

interface MobileMenuProps {
  links: { id: string; label: string }[];
  resumeUrl: string;
}

/** The section links for screens where the header has no room for them. */
export default function MobileMenu({ links, resumeUrl }: MobileMenuProps) {
  const dialog = React.useRef<HTMLDialogElement>(null);

  const open = () => {
    dialog.current?.showModal();
    if (prefersCalm()) return;
    gsap.fromTo(dialog.current, { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.5, ease: "power4.out" });
    gsap.fromTo(
      dialog.current!.querySelectorAll(".menu-word"),
      { yPercent: 112, rotate: 3 },
      { yPercent: 0, rotate: 0, duration: 0.7, stagger: 0.05, ease: "power4.out", delay: 0.08 }
    );
  };

  const close = () => dialog.current?.close();

  return (
    <>
      <button className="menu-toggle" onClick={open} aria-haspopup="dialog" aria-label="Open the menu">
        <i />
        <i />
      </button>
      <dialog className="menu-panel" ref={dialog} aria-label="Menu">
        <button className="menu-close" onClick={close} aria-label="Close the menu">
          <X size={20} />
        </button>
        <nav aria-label="Sections">
          {links.map(({ id, label }, i) => (
            <button
              key={id}
              onClick={() => {
                close();
                travelTo(id);
              }}
            >
              <small>{String(i + 1).padStart(2, "0")}</small>
              <span className="menu-clip">
                <span className="menu-word">{label}</span>
              </span>
            </button>
          ))}
        </nav>
        <a className="menu-resume" href={resumeUrl} download>
          DOWNLOAD RESUME
        </a>
      </dialog>
    </>
  );
}
