"use client";

// "Where your money went", grouped by category (ticket T17).
//
// Client component: it reads the live theme with useTheme() to build the teal
// shade ramp as plain color strings. (A theme-callback in `sx` would try to send
// a function across the server/client boundary, which RSC cannot serialize.)
//
// Accessibility notes (WCAG 2.2 AA):
// - The donut, its centre total, the dot texture, and the row bars are all
//   DECORATIVE (aria-hidden). Every figure also lives in text: the caption
//   carries the total, and each legend row reads "Groceries, $150.00, 75%", so a
//   screen reader gets everything without the chart (1.1.1, 1.4.1 Use of Color).
// - The teal shades are a sequential ramp DERIVED from the primary token, mapped
//   to the amount-sorted order, so darker = more spent is honest (chartShades.ts).
// - Semantic <li> legend rows under a real <h2> in a labelled region (1.3.1).

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import LocalGroceryStoreOutlinedIcon from "@mui/icons-material/LocalGroceryStoreOutlined";
import LocalCafeOutlinedIcon from "@mui/icons-material/LocalCafeOutlined";
import DirectionsCarOutlinedIcon from "@mui/icons-material/DirectionsCarOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import CelebrationOutlinedIcon from "@mui/icons-material/CelebrationOutlined";
import SavingsOutlinedIcon from "@mui/icons-material/SavingsOutlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import type { SvgIconComponent } from "@mui/icons-material";
import { useTheme } from "@mui/material/styles";
import { groupByCategory, totalSpending, type SpendingTxn } from "@/lib/spending";
import { shade, rankFactor } from "./chartShades";

// "$10,805.13" with thousands separators.
function money(n: number) {
  return `$${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// Split for the donut centre: big dollars, small cents.
function moneyParts(n: number) {
  const [dollars, cents] = n.toFixed(2).split(".");
  return { dollars: Number(dollars).toLocaleString("en-US"), cents };
}

function percent(share: number) {
  // Round for a calm, glanceable figure; never asks the user to do the math.
  return `${Math.round(share * 100)}%`;
}

// A friendly icon per known category (decorative, paired with the text label).
const CATEGORY_ICONS: Record<string, SvgIconComponent> = {
  Groceries: LocalGroceryStoreOutlinedIcon,
  "Dining & coffee": LocalCafeOutlinedIcon,
  Transport: DirectionsCarOutlinedIcon,
  Shopping: ShoppingBagOutlinedIcon,
  "Bills & utilities": ReceiptLongOutlinedIcon,
  Health: FavoriteBorderOutlinedIcon,
  Fun: CelebrationOutlinedIcon,
  "Savings & transfers": SavingsOutlinedIcon,
};

function iconFor(category: string): SvgIconComponent {
  return CATEGORY_ICONS[category] ?? CategoryOutlinedIcon;
}

// Donut geometry.
const SIZE = 200;
const STROKE = 34; // chunkier ring
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const CENTER = SIZE / 2;
const INNER_R = R - STROKE / 2; // radius of the hole
const HOLE_BOX = INNER_R * 2 - 16; // centre content, leaving an 8px gap to the ring
const GAP = 3; // circumference left blank at EACH segment end (all gaps equal)

export default function SpendingByCategory({ txns }: { txns: SpendingTxn[] }) {
  const theme = useTheme();
  const main = theme.palette.primary.main;
  const groups = groupByCategory(txns);
  const total = totalSpending(txns);

  // Nothing spent yet: the screen's empty state (T19) speaks to this, so the
  // chart simply stands aside rather than drawing an empty box.
  if (groups.length === 0) return null;

  const top = groups[0];
  const hero = moneyParts(total);
  const shades = groups.map((_, i) => shade(main, rankFactor(i, groups.length)));

  // Lay the segments around the ring with an EQUAL gap after every one. First
  // give every slice a minimum visible arc (so a tiny category is not lost or
  // swallowed by its gap), then take that back proportionally from the larger
  // slices so the ring still sums. This only changes the drawn widths; the
  // legend below always shows each category's true share.
  const MIN_FRAC = 0.03;
  const deficit = groups.reduce((s, g) => s + Math.max(MIN_FRAC - g.share, 0), 0);
  const bigSum = groups.reduce((s, g) => s + (g.share > MIN_FRAC ? g.share : 0), 0) || 1;
  const fracs = groups.map((g) =>
    g.share < MIN_FRAC ? MIN_FRAC : g.share - deficit * (g.share / bigSum)
  );
  const avail = C - groups.length * GAP;
  const arcs = groups.map((_, i) => {
    const start =
      fracs.slice(0, i).reduce((s, f) => s + f * avail, 0) + i * GAP;
    return { dash: Math.max(fracs[i] * avail, 0), offset: -start, color: shades[i] };
  });

  return (
    <Box component="section" aria-labelledby="spend-by-category-heading">
      <Typography
        id="spend-by-category-heading"
        variant="overline"
        component="h2"
        sx={{ color: "text.secondary", fontWeight: 600, display: "block", mb: 1 }}
      >
        Where your money went
      </Typography>

      {/* Donut: the "whole" at a glance, total in the middle. Decorative; the
          caption and legend carry every number as text. */}
      <Box
        aria-hidden="true"
        sx={{ position: "relative", width: SIZE, height: SIZE, mx: "auto", my: 1 }}
      >
        <Box component="svg" viewBox={`0 0 ${SIZE} ${SIZE}`} sx={{ width: "100%", height: "100%" }}>
          <defs>
            <pattern id="spend-dotgrid" width="12" height="12" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill={theme.palette.divider} />
            </pattern>
          </defs>
          {/* Subtle dot texture behind the ring. */}
          <rect x="0" y="0" width={SIZE} height={SIZE} fill="url(#spend-dotgrid)" opacity={0.7} />
          {/* The track ring: shows through the gaps between segments. */}
          <circle cx={CENTER} cy={CENTER} r={R} fill="none" stroke={theme.palette.divider} strokeWidth={STROKE} />
          {arcs.map((a, i) => (
            <circle
              key={groups[i].category}
              cx={CENTER}
              cy={CENTER}
              r={R}
              fill="none"
              stroke={a.color}
              strokeWidth={STROKE}
              strokeDasharray={`${a.dash} ${C}`}
              strokeDashoffset={a.offset}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
            />
          ))}
          {/* Clean the hole so the dots sit only around the ring, not behind the number. */}
          <circle cx={CENTER} cy={CENTER} r={INNER_R} fill={theme.palette.background.paper} />
        </Box>
        <Box
          sx={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: HOLE_BOX,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "baseline" }}>
            <Typography component="span" sx={{ fontSize: "1.3rem", fontWeight: 700, letterSpacing: "-0.01em" }}>
              ${hero.dollars}
            </Typography>
            <Typography component="span" sx={{ fontSize: "0.72rem", fontWeight: 600, color: "text.secondary" }}>
              .{hero.cents}
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            spent
          </Typography>
        </Box>
      </Box>

      <Typography variant="body2" sx={{ color: "text.secondary", textAlign: "center", mb: 2.5 }}>
        {money(total)} across {groups.length}{" "}
        {groups.length === 1 ? "category" : "categories"}. Most went to {top.category}.
      </Typography>

      <Stack component="ul" spacing={1.75} sx={{ listStyle: "none", m: 0, p: 0 }}>
        {groups.map((g, i) => (
          <Box component="li" key={g.category}>
            <Stack
              direction="row"
              sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.75 }}
            >
              <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
                <Box aria-hidden="true" component={iconFor(g.category)} sx={{ fontSize: 22, color: shades[i] }} />
                <Typography component="span" sx={{ fontWeight: 600 }}>
                  {g.category}
                </Typography>
              </Stack>
              <Typography component="span">
                <Box component="span" sx={{ fontWeight: 700 }}>
                  {money(g.total)}
                </Box>
                <Box component="span" sx={{ color: "text.secondary" }}>
                  {" "}
                  &middot; {percent(g.share)}
                </Box>
              </Typography>
            </Stack>
            {/* Mini shaded bar, back by request, alongside the donut. Decorative. */}
            <Box
              aria-hidden="true"
              sx={{ height: 8, borderRadius: 999, bgcolor: "action.hover", overflow: "hidden" }}
            >
              <Box
                sx={{
                  width: `${Math.max(g.share * 100, 3)}%`,
                  height: "100%",
                  borderRadius: 999,
                  bgcolor: shades[i],
                }}
              />
            </Box>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}
