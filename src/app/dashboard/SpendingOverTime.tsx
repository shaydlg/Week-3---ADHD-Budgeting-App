"use client";

// "Spending over time", bucketed by week (ticket T18).
//
// Client component: it reads the live theme with useTheme() to build the teal
// shades as plain color strings. (A theme-callback in `sx` would try to send a
// function across the server/client boundary, which RSC cannot serialize.)
//
// Accessibility notes (WCAG 2.2 AA):
// - Every week is announced as a full sentence to screen readers ("Week of
//   Nov 23: $50.00 spent") via a visually-hidden label; the bar, the pill, and
//   the short date are the sighted echo and are hidden from readers so nothing
//   is read twice (1.3.1, 1.1.1).
// - Height AND the printed figures carry the meaning. The teal shade is a
//   second, redundant cue (taller weeks are darker), derived from the primary
//   token, so the chart still reads perfectly in greyscale (1.4.1).
// - Bars grow from a shared zero baseline; figures sit outside the bars (1.4.11).

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { spendingByWeek, type SpendingTxn } from "@/lib/spending";
import { shade, magnitudeFactor } from "./chartShades";

const PLOT_HEIGHT = 128; // px, the tallest a bar can be

function money(n: number) {
  return `$${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// Whole dollars in the pill: a calmer, more glanceable label.
function dollars(n: number) {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

// Visually hidden, still read by screen readers (no layout impact).
const srOnly = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

export default function SpendingOverTime({
  txns,
  weeks = 4,
}: {
  txns: SpendingTxn[];
  weeks?: number;
}) {
  const theme = useTheme();
  const main = theme.palette.primary.main;
  const buckets = spendingByWeek(txns, weeks);
  const max = Math.max(...buckets.map((b) => b.total), 0);

  if (max === 0) return null; // the screen's empty state speaks to "nothing yet"

  const busiest = buckets.reduce((a, b) => (b.total > a.total ? b : a));

  return (
    <Box component="section" aria-labelledby="spend-over-time-heading">
      <Typography
        id="spend-over-time-heading"
        variant="h6"
        component="h2"
        sx={{ fontWeight: 600 }}
      >
        Spending over time
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5, mb: 2.5 }}>
        By week, most recent on the right. The busiest week was {busiest.label} at{" "}
        {money(busiest.total)}.
      </Typography>

      <Box
        component="ul"
        sx={{
          listStyle: "none",
          m: 0,
          p: 0,
          display: "grid",
          gridTemplateColumns: `repeat(${buckets.length}, 1fr)`,
          gap: 1,
          alignItems: "end",
        }}
      >
        {buckets.map((b) => {
          const heightPct = max > 0 ? (b.total / max) * 100 : 0;
          const color = shade(main, magnitudeFactor(b.total, max));
          // The peak week gets a filled teal pill; the rest stay quiet.
          const isPeak = b.total > 0 && b.total === busiest.total;
          return (
            <Box
              component="li"
              key={b.start}
              sx={{ display: "flex", flexDirection: "column", alignItems: "center" }}
            >
              <Box component="span" sx={srOnly}>
                Week of {b.label}: {money(b.total)} spent
              </Box>

              {/* Soft pill with the week's total, floating above its bar. */}
              <Box
                aria-hidden="true"
                sx={{
                  mb: 1,
                  px: 1,
                  py: 0.25,
                  borderRadius: 999,
                  // The peak reads like a passive secondary button: teal outline
                  // and a light teal fill. The rest stay quiet grey.
                  border: "1.5px solid",
                  borderColor: isPeak ? "primary.main" : "transparent",
                  bgcolor: isPeak ? shade(main, 0.84) : "action.hover",
                  color: isPeak ? "primary.dark" : "text.primary",
                  fontWeight: 600,
                  fontSize: "0.8125rem",
                  lineHeight: 1.5,
                }}
              >
                {dollars(b.total)}
              </Box>

              {/* Fixed-height plot so every week lines up. A faint full-height
                  "capacity" track sits behind each bar, so even a quiet week
                  shows something; the teal fill grows up from zero inside it.
                  Decorative for screen readers. */}
              <Box
                aria-hidden="true"
                sx={{
                  height: PLOT_HEIGHT,
                  width: "100%",
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "center",
                }}
              >
                <Box
                  sx={{
                    width: "72%",
                    height: "100%",
                    bgcolor: "action.hover",
                    borderRadius: "10px",
                    display: "flex",
                    alignItems: "flex-end",
                    overflow: "hidden",
                  }}
                >
                  <Box
                    sx={{
                      width: "100%",
                      // A 6px floor keeps a small nonzero week visible; a truly
                      // empty week shows just the track (its $0 pill sits above).
                      height: b.total > 0 ? `max(${heightPct}%, 6px)` : 0,
                      bgcolor: color,
                    }}
                  />
                </Box>
              </Box>

              <Typography
                aria-hidden="true"
                variant="caption"
                sx={{ mt: 1, color: "text.secondary" }}
              >
                {b.label}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
