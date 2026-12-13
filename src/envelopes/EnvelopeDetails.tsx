import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "../shared/Icon";

// Keep the password and the main action outside the scrolling area. Measure
// the full space available before reserving a row for the scroll control.
export function EnvelopeDetails({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [atEnd, setAtEnd] = useState(false);

  function updatePosition() {
    const el = viewport.current!;
    setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 1);
  }

  useLayoutEffect(() => {
    const measure = () => {
      setOverflow(content.current!.offsetHeight > container.current!.clientHeight);
      updatePosition();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container.current!);
    observer.observe(viewport.current!);
    observer.observe(content.current!);
    return () => observer.disconnect();
  }, []);

  function scrollDetails() {
    const el = viewport.current!;
    el.scrollTop = atEnd ? 0 : el.scrollTop + el.clientHeight * 0.85;
  }

  return (
    <div className="envelope-details" ref={container}>
      <div className="envelope-scroll" ref={viewport} onScroll={updatePosition}
        role="region" aria-label="Envelope details" tabIndex={overflow ? 0 : undefined}>
        <div className="envelope-face" ref={content}>{children}</div>
      </div>
      {overflow && (
        <button className="scroll-details" type="button" data-more={!atEnd || undefined} onClick={scrollDetails}>
          {atEnd ? "Back to top" : "Scroll for more"}
          <Icon name={atEnd ? "up" : "down"} size={16} />
        </button>
      )}
    </div>
  );
}
