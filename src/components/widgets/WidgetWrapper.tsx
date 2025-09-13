// src/components/widgets/WidgetWrapper.tsx
import React from "react";

type WidgetWrapperProps = {
  title?: string;
  icon?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  bgColor?: string;   // basis widgetkleur
  textColor?: string; // tekst/iconkleur (default wit)
  children: React.ReactNode;
  /** Optioneel element rechts in de header (bv. dropdown/select) */
  headerRight?: React.ReactNode;
};

// ---- helpers ---------------------------------------------------
function clamp(n: number, min = 0, max = 255) { return Math.min(max, Math.max(min, n)); }
function toRgbString(r: number, g: number, b: number) {
  return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
}
function hexToRgb(hex: string): [number, number, number] | null {
  const h = hex.replace('#', '').trim();
  if (h.length === 3) {
    const r = parseInt(h[0] + h[0], 16);
    const g = parseInt(h[1] + h[1], 16);
    const b = parseInt(h[2] + h[2], 16);
    return [r, g, b];
  }
  if (h.length === 6) {
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}
function rgbStringToRgb(rgb: string): [number, number, number] | null {
  const m = rgb.match(/rgba?\s*\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!m) return null;
  return [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)];
}
/** Maak kleur X% donkerder (default 16%). Werkt voor #hex en rgb()/rgba(). */
function darken(color: string, amount = 0.16): string {
  if (!color) return color;
  const c = color.trim();
  let rgb: [number, number, number] | null = null;

  if (c.startsWith('#')) rgb = hexToRgb(c);
  else if (c.toLowerCase().startsWith('rgb')) rgb = rgbStringToRgb(c);

  if (!rgb) return color;

  const [r, g, b] = rgb;
  const k = 1 - amount;
  return toRgbString(r * k, g * k, b * k);
}
// ----------------------------------------------------------------

export default function WidgetWrapper({
  title,
  icon,
  size = "md",
  bgColor = "#1f4557",
  textColor = "#ffffff",
  children,
  headerRight,
}: WidgetWrapperProps) {
  const headerBg = darken(bgColor, 0.16); // iets donkerder voor extra contrast

  const padY = size === "sm" ? "py-1.5" : size === "lg" ? "py-3" : "py-2";
  const textSize = size === "sm" ? "text-sm" : size === "lg" ? "text-base" : "text-sm";

  return (
    <div
      className="w-full rounded-md shadow-sm text-sm border border-black/10 dark:border-white/10 overflow-hidden"
      style={{ backgroundColor: bgColor, color: textColor }}
    >
      {(title || icon || headerRight) && (
        <div
          className={`px-4 ${padY} ${textSize} rounded-t-md border-b border-white/10`}
          style={{ backgroundColor: headerBg, color: textColor }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {icon ? <span className="shrink-0" style={{ color: textColor }}>{icon}</span> : null}
              {title ? <span className="font-semibold">{title}</span> : null}
            </div>
            {headerRight ? <div className="flex items-center">{headerRight}</div> : null}
          </div>
        </div>
      )}

      <div className="p-4">
        {children}
      </div>
    </div>
  );
}
