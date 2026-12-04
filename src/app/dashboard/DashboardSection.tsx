"use client";

import { Children, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Collapse from "@mui/material/Collapse";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import { UI } from "./uiStyles";

// A dashboard section: an almost-white card with a header, a quiet summary line
// under it, and a list that previews the first `previewCount` items. When there
// are more, a single "Show all" toggle lives in the header (top-right), so every
// section reads the same way and the actions stay in one predictable spot
// (COGA: consistent layout, reduce clutter).
export default function DashboardSection({
  title,
  subline,
  headerAction,
  lead,
  previewCount,
  gap = 1,
  empty,
  footer,
  children,
}: {
  title: string;
  subline?: string;
  headerAction?: ReactNode; // sits next to the title (e.g. a refresh icon)
  lead?: ReactNode; // a summary element shown above the list (e.g. a preview)
  previewCount: number;
  gap?: number;
  empty?: ReactNode; // shown instead of the list when there is nothing
  footer?: ReactNode; // actions below the list (e.g. Connect a bank, Add a bill)
  children?: ReactNode;
}) {
  const items = Children.toArray(children);
  const preview = items.slice(0, previewCount);
  const rest = items.slice(previewCount);
  const [open, setOpen] = useState(false);
  const showToggle = !empty && rest.length > 0;

  return (
    <Box
      component="section"
      sx={{ border: 1, borderColor: "divider", borderRadius: "12px", p: 2.5, bgcolor: UI.sectionBg }}
    >
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
        <Stack direction="row" sx={{ alignItems: "center", gap: 1, minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
          {headerAction}
        </Stack>
        {showToggle && (
          <Button
            variant="text"
            size="small"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            sx={{ color: "primary.main", flexShrink: 0 }}
          >
            {open ? "Show less" : "Show all"}
          </Button>
        )}
      </Stack>

      {subline && (
        <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.25, fontSize: "0.8125rem" }}>
          {subline}
        </Typography>
      )}

      {lead}

      <Box sx={{ mt: 1.75 }}>
        {empty ? (
          empty
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap }}>
            {preview}
            {rest.length > 0 && (
              <Collapse in={open} unmountOnExit>
                <Box sx={{ display: "flex", flexDirection: "column", gap, pt: gap ? gap : undefined }}>
                  {rest}
                </Box>
              </Collapse>
            )}
          </Box>
        )}
      </Box>

      {footer && (
        <>
          {/* Separate the list above from the add / manage actions below. */}
          <Divider sx={{ mt: 2.75 }} />
          <Box sx={{ mt: 2.75, display: "flex", flexDirection: "column", gap: 1 }}>{footer}</Box>
        </>
      )}
    </Box>
  );
}
