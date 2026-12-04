"use client";

import { useFormStatus } from "react-dom";
import IconButton from "@mui/material/IconButton";
import RefreshIcon from "@mui/icons-material/Refresh";
import CircularProgress from "@mui/material/CircularProgress";

// A compact refresh control: an icon instead of a text button, to keep the
// section header light (less to read among several actions). Must be rendered
// inside a <form> whose action refreshes transactions; it shows a spinner while
// that action runs (Nielsen: visibility of system status).
export default function RefreshButton() {
  const { pending } = useFormStatus();
  return (
    <IconButton
      type="submit"
      size="small"
      disabled={pending}
      aria-label="Refresh transactions"
      sx={{ color: "primary.main" }}
    >
      {pending ? <CircularProgress size={18} color="inherit" /> : <RefreshIcon fontSize="small" />}
    </IconButton>
  );
}
