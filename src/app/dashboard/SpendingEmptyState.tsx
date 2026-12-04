// Calm empty state for the spending screen (ticket T19).
//
// The point: when there is little or no spending yet, the screen should feel
// like "here is what will appear", never like something is broken. So it keeps
// the real headings, shows faint preview bars where the live chart will be, and
// offers one gentle next step. As soon as transactions arrive, the screen's
// parent swaps this out for the real charts (no action needed from the user).
//
// Accessibility (WCAG 2.2 AA / COGA):
// - Plain language, one idea at a time, a single clear next step.
// - The preview bars are purely decorative, so they are hidden from screen
//   readers (aria-hidden); the words carry the whole message (1.1.1, 1.4.1).
// - Calm, non-alarming tone and colors. Nothing here reads as an error.

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";

// Faint, evenly-calming placeholder bars that hint at the real chart to come.
function PreviewBars() {
  const widths = [78, 56, 40, 26, 16];
  return (
    <Stack component="div" aria-hidden="true" spacing={1.25} sx={{ my: 1 }}>
      {widths.map((w, i) => (
        <Box key={i} sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Box
            sx={{
              width: 64,
              height: 10,
              borderRadius: 999,
              bgcolor: "action.hover",
            }}
          />
          <Box
            sx={{
              flexGrow: 1,
              height: 10,
              borderRadius: 999,
              bgcolor: "action.hover",
              maxWidth: `${w}%`,
            }}
          />
        </Box>
      ))}
    </Stack>
  );
}

export default function SpendingEmptyState() {
  return (
    <Box component="section" aria-labelledby="spending-empty-heading">
      <Typography
        id="spending-empty-heading"
        variant="h6"
        component="h2"
        sx={{ fontWeight: 600 }}
      >
        Your spending will show up here
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5, mb: 2 }}>
        Once your bank transactions come in, you will see them grouped by
        category and by week, with the adding-up already done for you. There is
        nothing you need to track by hand.
      </Typography>

      <PreviewBars />

      <Typography variant="body2" sx={{ color: "text.secondary", mt: 2, mb: 2 }}>
        No transactions yet? Connect a bank or press Refresh on your dashboard,
        and this view fills in on its own.
      </Typography>

      <Button href="/dashboard" variant="outlined" size="small">
        Go to your dashboard
      </Button>
    </Box>
  );
}
