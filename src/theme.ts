"use client";

// This file is the app's single source of truth for how everything looks:
// color, type, spacing, corners, and the default shape of buttons, cards, and
// inputs. Material UI reads it once and applies it everywhere, so every screen
// stays consistent and calm without us repeating styles by hand.
//
// Think of it as the paint, fonts, and rulers for the whole house. Change a
// value here and the whole app updates. The "use client" line is required
// because the theme runs in the browser.
//
// Design intent (from the MVP vision): calm, uncluttered, no-shame, ADHD-first.
// Accessibility is a requirement, not a nicety, so every color pairing below is
// chosen to clear WCAG 2.2 AA contrast (4.5:1 for normal text, 3:1 for large
// text and UI edges), and we keep a strong, visible focus ring for keyboard use.

import { createTheme } from "@mui/material/styles";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

// ---------------------------------------------------------------------------
// 1. COLOR TOKENS
// Named colors in one place. Components never hardcode a hex; they ask for a
// token (primary.main, text.secondary, success.main, ...). That is what keeps
// the palette honest and easy to retune.
// ---------------------------------------------------------------------------
const tokens = {
  // Calm blue-leaning teal. The trust/brand color and the hero "safe to spend"
  // number. #0a7f94 on white is 4.69:1, so white text on filled teal passes AA.
  teal: { light: "#3fa0b2", main: "#0a7f94", dark: "#076575" },
  // Soft periwinkle-purple accent. Used sparingly; kept dark enough for AA.
  purple: { light: "#7b73d4", main: "#514ab0", dark: "#3b357f" },

  // Semantic colors. Deliberately muted, never alarm-bright: this app soothes,
  // it does not scold. Each passes AA for its job (white text on fill, or as
  // text on a light surface).
  green: { main: "#2e7d5b", dark: "#1f5d42" }, // a gentle win: "paid", on track
  amber: { main: "#8a5a00" }, // caution, not danger: used when a number dips low
  rose: { main: "#b3261e", dark: "#8c1d17" }, // destructive actions (remove, delete)

  // Neutrals. One warm grey family for text and lines, so nothing feels cold.
  ink: "#1b201e", // near-black body text (about 15:1 on white)
  inkSoft: "#5a615d", // quiet secondary text, still AA (about 6.6:1 on white)
  line: "#e4e7e4", // hairline dividers and card borders
  canvas: "#f7f8f6", // the page behind cards: a soft off-white, not stark
  surface: "#ffffff", // cards and raised surfaces
};

const theme = createTheme({
  palette: {
    mode: "light",
    primary: { ...tokens.teal, contrastText: "#ffffff" },
    secondary: { ...tokens.purple, contrastText: "#ffffff" },
    success: { ...tokens.green, contrastText: "#ffffff" },
    warning: { main: tokens.amber.main, contrastText: "#ffffff" },
    error: { ...tokens.rose, contrastText: "#ffffff" },
    text: { primary: tokens.ink, secondary: tokens.inkSoft },
    background: { default: tokens.canvas, paper: tokens.surface },
    divider: tokens.line,
  },

  shape: {
    borderRadius: 12, // gentle, rounded corners everywhere
  },

  // ---------------------------------------------------------------------------
  // 2. TYPOGRAPHY SCALE
  // A small, deliberate set of sizes with generous line-height. COGA ("Content
  // Usable") guidance: comfortable spacing and clear hierarchy lower the reading
  // load. We set the few styles the app actually uses rather than overriding all.
  // ---------------------------------------------------------------------------
  typography: {
    // Interim stack: the device's own clean UI font (San Francisco on Mac,
    // Segoe on Windows, Roboto on Android), no Geist. We swap in the chosen
    // Google font here once it is picked from the font explorer.
    fontFamily:
      "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, sans-serif",
    h1: { fontSize: "2.25rem", fontWeight: 700, lineHeight: 1.2 },
    h3: { fontSize: "2.75rem", fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.01em" }, // the "safe to spend" number
    h4: { fontSize: "1.75rem", fontWeight: 600, lineHeight: 1.25 }, // page title
    h6: { fontSize: "1.125rem", fontWeight: 600, lineHeight: 1.4 }, // section titles
    body1: { fontSize: "1rem", lineHeight: 1.6 },
    body2: { fontSize: "0.9375rem", lineHeight: 1.6 },
    // A quiet label, but not a tiny whisper: readable weight and spacing.
    overline: { fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.08em", lineHeight: 1.6 },
    button: { fontWeight: 600, letterSpacing: 0 },
  },

  // ---------------------------------------------------------------------------
  // 3. COMPONENT DEFAULTS
  // Set the resting shape of core components once, so screens stay clean and we
  // do not restyle the same button in ten places.
  // ---------------------------------------------------------------------------
  components: {
    // A visible, high-contrast focus ring for keyboard and switch users
    // (WCAG 2.2: Focus Appearance). Applied globally, not just to buttons.
    MuiCssBaseline: {
      styleOverrides: {
        "*:focus-visible": {
          outline: `3px solid ${tokens.teal.main}`,
          outlineOffset: "2px",
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true, // flat and calm, no drop shadows
      },
      styleOverrides: {
        root: {
          textTransform: "none", // "Add bill", not "ADD BILL": easier to read
          borderRadius: 4, // crisp, slightly squared corners on buttons
          paddingInline: "16px",
          boxShadow: "none", // no shadow at rest...
          "&:hover": { boxShadow: "none" }, // ...or on hover
        },
        // Filled buttons (all of ours are primary): clear hover and pressed
        // states so a tap visibly registers (Nielsen: visibility of system status).
        contained: {
          "&:hover": { backgroundColor: "#076575" }, // primary.dark
          "&:active": { backgroundColor: "#065a6a" }, // pressed: a touch deeper
        },
      },
    },
    MuiCard: {
      defaultProps: { variant: "outlined" },
      styleOverrides: {
        root: {
          borderColor: tokens.line,
          borderRadius: 14,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600 },
      },
    },
    // Form fields and a select's closed box share the rows' 8px radius.
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 8 },
      },
    },
    // Dropdown menu: 8px radius to match, plus 8px padding so the hover
    // highlight keeps a margin from the menu's edges, and gently rounded items.
    MuiMenu: {
      styleOverrides: {
        paper: { borderRadius: 8 },
        list: { padding: 8 },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: { borderRadius: 4 },
      },
    },
    // Use the same outline chevron as the rows, not MUI's filled triangle.
    MuiSelect: {
      defaultProps: { IconComponent: ExpandMoreIcon },
    },
    MuiLink: {
      defaultProps: { underline: "hover" },
    },
  },
});

export default theme;
