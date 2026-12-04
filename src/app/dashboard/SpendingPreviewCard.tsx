"use client";

// The spending summary that leads the dashboard's "Spending" section and links
// to the full breakdown (/dashboard/spending). It shows the SAME 30-day total
// and categories as the detail list below it, so the two never disagree.
//
// Client component: it reads the live theme to colour the mini bar with the
// exact same teal ramp as the full donut (one segment per category, darkest =
// biggest), so the preview and the real chart match.
//
// Accessibility: the whole summary is one link (keyboard-focusable, clear
// label); the mini bar is decorative.

import { useTheme } from "@mui/material/styles";
import { groupByCategory, totalSpending, type SpendingTxn } from "@/lib/spending";
import { shade, rankFactor } from "./chartShades";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CardActionArea from "@mui/material/CardActionArea";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

function money(n: number) {
  return `$${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function SpendingPreviewCard({ txns }: { txns: SpendingTxn[] }) {
  const theme = useTheme();
  const main = theme.palette.primary.main;
  const groups = groupByCategory(txns);
  const total = totalSpending(txns);
  const hasSpending = groups.length > 0;
  // Same ramp and order as the donut on the full page.
  const shades = groups.map((_, i) => shade(main, rankFactor(i, groups.length)));

  return (
    <Box sx={{ mt: 1.75 }}>
      <CardActionArea
        href="/dashboard/spending"
        aria-label="See your full spending breakdown"
        sx={{
          display: "block",
          textAlign: "left",
          p: 2,
          borderRadius: "12px",
          // A faint teal frame so the summary reads as its own card.
          border: "1px solid",
          borderColor: shade(main, 0.8),
        }}
      >
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
          <Box sx={{ minWidth: 0 }}>
            {hasSpending ? (
              <>
                <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  {money(total)}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Most went to {groups[0].category} &middot; See the breakdown
                </Typography>
              </>
            ) : (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Your spending breakdown shows up here once transactions come in.
              </Typography>
            )}
          </Box>
          <ChevronRightIcon sx={{ color: "text.secondary", flexShrink: 0 }} />
        </Stack>

        {hasSpending && (
          <Box
            aria-hidden="true"
            sx={{
              display: "flex",
              gap: "2px",
              height: 10,
              borderRadius: 999,
              overflow: "hidden",
              bgcolor: "background.paper",
              mt: 1.5,
            }}
          >
            {groups.map((g, i) => (
              <Box
                key={g.category}
                sx={{ flexGrow: g.total, flexBasis: 0, minWidth: 0, bgcolor: shades[i] }}
              />
            ))}
          </Box>
        )}
      </CardActionArea>
    </Box>
  );
}
