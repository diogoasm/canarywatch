"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { CanaryStatus } from "@/types";
import { CANARY_MEANING } from "@/lib/canary";

interface CanaryIconProps {
  status?: CanaryStatus;
  size?: number;
  showLabel?: boolean;
  className?: string;
  glow?: boolean;
  /** Fade between colours when the status changes, instead of switching. */
  smooth?: boolean;
  /** Red pulses three times by default; false keeps it still. */
  pulse?: boolean;
  /** Sizes the bird with CSS (for sizes that change by breakpoint). */
  svgClassName?: string;
}

// Plays once, then this many times in all.
const PULSE_COUNT = 3;

const statusColors: Record<CanaryStatus, string> = {
  red: "#E03B3B",
  yellow: "#F5C842",
  green: "#2D9E6B",
  grey: "#C4C0B8",
};

export default function CanaryIcon({
  status = "grey",
  size = 20,
  showLabel = false,
  className = "",
  glow = false,
  smooth = false,
  pulse = true,
  svgClassName,
}: CanaryIconProps) {
  const color = statusColors[status];
  const { label } = CANARY_MEANING[status];
  const reduce = useReducedMotion();

  // Only red asks for attention: three pulses, then it holds still. Yellow
  // and green never move.
  const pulsing = !reduce && pulse && status === "red";
  const pulseDuration = 1.5;
  const glowing = glow && status === "red" && !reduce;

  const animateProps: Record<string, (number | string)[]> = {};
  const transitionProps: Record<string, object> = {};

  if (pulsing) {
    animateProps.scale = [1, 1.08, 1];
    transitionProps.scale = {
      duration: pulseDuration,
      repeat: PULSE_COUNT - 1,
      ease: "easeInOut",
    };
  }
  if (glowing) {
    animateProps.boxShadow = [
      "0 0 0px rgba(224,59,59,0)",
      "0 0 8px rgba(224,59,59,0.4)",
      "0 0 0px rgba(224,59,59,0)",
    ];
    transitionProps.boxShadow = {
      duration: pulseDuration,
      repeat: PULSE_COUNT - 1,
      ease: "easeInOut",
    };
  }

  const hasAnimation = pulsing || glowing;

  // As a style, a colour change can transition; as an attribute it can't.
  const fade = smooth ? "700ms ease" : undefined;
  const fill = smooth
    ? { style: { fill: color, transition: `fill ${fade}` } }
    : { fill: color };
  const stroke = smooth
    ? { style: { stroke: color, transition: `stroke ${fade}` } }
    : { stroke: color };

  return (
    <span
      className={`inline-flex items-center gap-1.5 ${className}`}
      title={label}
    >
      <motion.span
        className="inline-flex"
        style={{ borderRadius: "50%" }}
        animate={hasAnimation ? animateProps : undefined}
        transition={hasAnimation ? transitionProps : undefined}
      >
        <svg
          width={size}
          height={size}
          className={svgClassName}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label={`Canary: ${label}`}
        >
          {/* Body */}
          <ellipse cx="12" cy="13" rx="6" ry="5" {...fill} />
          {/* Head */}
          <circle cx="15.5" cy="8.5" r="3.5" {...fill} />
          {/* Wing detail */}
          <ellipse cx="9" cy="13" rx="3.5" ry="2.5" {...fill} opacity="0.7" />
          {/* Beak */}
          <polygon points="18.5,8 21,9 18.5,10" fill="#1A1A1A" opacity="0.4" />
          {/* Eye */}
          <circle cx="16.5" cy="7.8" r="0.8" fill="#1A1A1A" opacity="0.6" />
          {/* Tail */}
          <path
            d="M6 15 Q4 17 3 20 Q5 18 7 17"
            {...stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.8"
          />
          {/* Legs */}
          <line
            x1="11"
            y1="18"
            x2="10"
            y2="21"
            {...stroke}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.6"
          />
          <line
            x1="13"
            y1="18"
            x2="14"
            y2="21"
            {...stroke}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.6"
          />
        </svg>
      </motion.span>
      {showLabel && (
        <span
          className="text-xs font-body font-medium"
          style={{ color }}
        >
          {label}
        </span>
      )}
    </span>
  );
}

export function CanaryLogoIcon({
  size = 24,
  color = "#F5C842",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <ellipse cx="12" cy="13" rx="6" ry="5" fill={color} />
      <circle cx="15.5" cy="8.5" r="3.5" fill={color} />
      <ellipse cx="9" cy="13" rx="3.5" ry="2.5" fill={color} opacity="0.7" />
      <polygon points="18.5,8 21,9 18.5,10" fill="#1A1A1A" opacity="0.5" />
      <circle cx="16.5" cy="7.8" r="0.8" fill="#1A1A1A" opacity="0.7" />
      <path
        d="M6 15 Q4 17 3 20 Q5 18 7 17"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <line x1="11" y1="18" x2="10" y2="21" stroke="#D4A800" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="13" y1="18" x2="14" y2="21" stroke="#D4A800" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
