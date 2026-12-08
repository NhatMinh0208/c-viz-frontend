import React, { useEffect, useRef, useId } from "react";
import { Tooltip } from "bootstrap";

interface SliderLabelProps {
  tooltip: string;
  // A call mark (default) or a note mark (B4.3).
  variant?: "call" | "note";
  label?: string;
}

const SliderLabel: React.FC<SliderLabelProps> = ({
  tooltip,
  variant = "call",
  label,
}) => {
  const tooltipRef = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!tooltipRef.current) return;
    const t = new Tooltip(tooltipRef.current, {
      title: tooltip,
      placement: "bottom",
      trigger: "hover",
    });
    return () => t.disable();
  });
  return (
    <a
      className={
        "icon-link icon-link-hover" + (variant === "note" ? " text-warning" : "")
      }
      style={
        {
          "--bs-icon-link-transform": "translate3d(0, -.175rem, 0)",
        } as React.CSSProperties
      }
      href={"#" + id}
      ref={tooltipRef}
      aria-label={label}
    >
      {variant === "note" ? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          fill="currentColor"
          className="bi bi-exclamation-circle-fill"
          viewBox="0 0 16 16"
        >
          <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0M8 4a.905.905 0 0 0-.9.995l.35 3.507a.552.552 0 0 0 1.1 0l.35-3.507A.905.905 0 0 0 8 4m.002 6a1 1 0 1 0 0 2 1 1 0 0 0 0-2" />
        </svg>
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          fill="currentColor"
          className="bi bi-arrow-up-short"
          viewBox="0 0 16 16"
        >
          <path
            fillRule="evenodd"
            d="M8 12a.5.5 0 0 0 .5-.5V5.707l2.146 2.147a.5.5 0 0 0 .708-.708l-3-3a.5.5 0 0 0-.708 0l-3 3a.5.5 0 1 0 .708.708L7.5 5.707V11.5a.5.5 0 0 0 .5.5"
          />
        </svg>
      )}
    </a>
  );
};

export default SliderLabel;
