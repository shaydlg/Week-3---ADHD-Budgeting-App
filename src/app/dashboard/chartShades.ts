// A graduated ramp of the brand teal for the spending charts.
//
// Every shade is DERIVED from the theme's primary color (never hardcoded), so
// if the UI chat retunes the teal in theme.ts, this ramp retunes with it. We
// only vary lightness within the one hue, which is the accepted way to show
// magnitude with a single color (sequential palette): darker = more, lighter =
// less. It stays colorblind-safe and, because every bar also carries a text
// label, meaning never rides on color alone (WCAG 1.4.1).

import { lighten, darken } from "@mui/material/styles";

/**
 * Turn a base color plus a signed factor into a shade.
 * Negative darkens, positive lightens, 0 is the base color.
 */
export function shade(base: string, factor: number): string {
  if (factor < 0) return darken(base, -factor);
  if (factor > 0) return lighten(base, factor);
  return base;
}

/**
 * A rank ramp for a sorted list: item 0 (the largest) is darkest, the last item
 * is lightest. Returns the signed factor to pass to shade().
 */
export function rankFactor(
  index: number,
  count: number,
  darkest = -0.38,
  lightest = 0.64
): number {
  if (count <= 1) return darkest;
  const p = index / (count - 1);
  return darkest + (lightest - darkest) * p;
}

/**
 * A magnitude ramp keyed to a value's size against the biggest value: the
 * tallest is darkest, smaller ones lighten toward the top of the scale.
 */
export function magnitudeFactor(
  value: number,
  max: number,
  darkest = -0.32,
  lightest = 0.62
): number {
  if (max <= 0) return lightest;
  const p = 1 - value / max; // 0 at the max (dark), 1 at zero (light)
  return darkest + (lightest - darkest) * p;
}
