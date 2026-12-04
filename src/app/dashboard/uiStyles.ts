// Shared presentational styles for the dashboard, translated from the approved
// design explorer. Centralizing them keeps the bill rows, account rows, and the
// page visually consistent, and keeps the hover/pressed states in one place.
//
// This file is styling only: no data, no logic. The color values mirror the
// theme tokens (src/theme.ts); a few row-specific tints that are not in the
// palette live here with names.

import type { SxProps, Theme } from "@mui/material/styles";

export const UI = {
  rowLine: "#e4e7e4", // the hairline around a row at rest
  rowHoverBg: "#f0f8fa", // a very light teal wash on hover
  rowHoverLine: "#bfe0e6",
  tertiaryLine: "#cfd2cf", // neutral border on tertiary buttons
  heroBg: "#e8f4f7", // the safe-to-spend panel fill
  heroBorder: "#8fc9d4",
  reminderBg: "#f6fbfc", // reminder cards: the faintest teal wash, lighter than heroBg, not white
  sectionBg: "#fcfcfb", // section cards: almost white, one step off pure white
} as const;

// A clickable row. The whole surface toggles its detail drawer on click (a
// mouse convenience); the chevron button inside is the keyboard and
// screen-reader control, so the row itself is not a nested button.
export const rowSx: SxProps<Theme> = {
  border: `1px solid ${UI.rowLine}`,
  borderRadius: "8px",
  p: 2,
  cursor: "pointer",
  transition: "background-color .15s ease, border-color .15s ease",
  "&:hover": { backgroundColor: UI.rowHoverBg, borderColor: UI.rowHoverLine },
};

// Ghost button (Connect a bank, Add a bill): teal text, neutral border, with a
// light teal hover and a slightly deeper pressed state.
export const ghostBtnSx: SxProps<Theme> = {
  color: "primary.main",
  borderColor: UI.rowLine,
  "&:hover": { backgroundColor: "#eef6f8", borderColor: UI.rowHoverLine },
  "&:active": { backgroundColor: "#e0f0f4" },
};

// Tertiary button (Edit): dark text, neutral border.
export const tertiaryBtnSx: SxProps<Theme> = {
  color: "text.primary",
  borderColor: UI.tertiaryLine,
  "&:hover": { backgroundColor: "#f2f3f1", borderColor: "#b9bdb8" },
  "&:active": { backgroundColor: "#e9ebe8" },
};

// Tertiary danger (Delete, Remove): red text, neutral border.
export const tertiaryDangerBtnSx: SxProps<Theme> = {
  color: "error.main",
  borderColor: UI.tertiaryLine,
  "&:hover": { backgroundColor: "#fbeeed", borderColor: "#e3b9b6" },
  "&:active": { backgroundColor: "#f6e0de" },
};

// A small outlined tag/chip that keeps a white background even when its row is
// hovered, so it stays legible on the teal wash.
export const outlineChipSx: SxProps<Theme> = {
  backgroundColor: "background.paper",
  fontWeight: 500,
};

// The key/value facts grid inside an expanded drawer.
export const factsGridSx: SxProps<Theme> = {
  display: "grid",
  gridTemplateColumns: "max-content 1fr",
  rowGap: 0.75,
  columnGap: 2,
};
