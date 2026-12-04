import Box from "@mui/material/Box";

// The Steadyspend logo: the teal "even keel" ring mark plus the two-tone
// wordmark (steady in ink, spend in teal). The mark is one color (the brand
// teal via currentColor); the visible wordmark is decorative for screen
// readers because the mark already carries the accessible name "Steadyspend".
export default function Logo({ height = 26 }: { height?: number }) {
  return (
    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
      <Box
        component="svg"
        viewBox="0 0 64 56"
        role="img"
        aria-label="Steadyspend"
        sx={{ height, width: (height * 64) / 56, color: "primary.main", flexShrink: 0, display: "block" }}
      >
        <circle cx="32" cy="20" r="12.5" fill="none" stroke="currentColor" strokeWidth="3.25" />
        <text
          x="32"
          y="25"
          textAnchor="middle"
          fontSize="14"
          fontWeight="700"
          fill="currentColor"
          fontFamily="system-ui, sans-serif"
        >
          $
        </text>
        <line x1="10" y1="45" x2="54" y2="45" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
      </Box>
      <Box
        component="span"
        aria-hidden="true"
        sx={{ fontWeight: 700, fontSize: height * 0.82, letterSpacing: "-0.02em", lineHeight: 1 }}
      >
        <Box component="span" sx={{ color: "text.primary" }}>steady</Box>
        <Box component="span" sx={{ color: "primary.main" }}>spend</Box>
      </Box>
    </Box>
  );
}
