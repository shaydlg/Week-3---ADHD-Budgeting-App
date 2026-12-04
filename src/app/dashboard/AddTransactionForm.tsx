"use client";

// The optional "add a transaction by hand" form (T20). One screen, three
// fields, gentle prompts.
//
// Accessibility (WCAG 2.2 AA / COGA):
// - Every field has a visible, linked <label> (via MUI TextField).
// - A missing or odd field shows a calm prompt IN WORDS (helperText), so the
//   message never rides on red color alone (1.4.1).
// - The result ("Added Coffee...") is announced to screen readers through a
//   polite live region (4.1.3 Status Messages).
// - It is clearly optional and sits apart from the automatic spending view.
//
// The inputs are uncontrolled. One action state lives in the parent; the fields
// subcomponent is keyed by the server's success counter, so it remounts (and
// clears) only after a save really lands, never on a validation miss.

import { useActionState, useEffect, useRef } from "react";
import { addManualTransaction } from "./spending/manual-actions";
import {
  INITIAL_ADD_TXN_STATE,
  type AddTxnState,
} from "./spending/manual-add-state";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import Button from "@mui/material/Button";

function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function Fields({
  state,
  formAction,
  isPending,
}: {
  state: AddTxnState;
  formAction: (formData: FormData) => void;
  isPending: boolean;
}) {
  const dateRef = useRef<HTMLInputElement>(null);
  const prompt = state.fieldErrors ?? {};

  // Pre-fill the date with today after mount (a DOM write, not React state, so
  // there is no server/client hydration mismatch). Runs again when this
  // subcomponent remounts after a successful save.
  useEffect(() => {
    if (dateRef.current && !dateRef.current.value) {
      dateRef.current.value = todayISO();
    }
  }, []);

  return (
    <Box component="form" action={formAction}>
      <Stack spacing={2}>
        <TextField
          name="description"
          label="What was it for?"
          placeholder="Coffee, groceries, cash"
          error={Boolean(prompt.description)}
          helperText={prompt.description ?? " "}
          fullWidth
        />
        <TextField
          name="amount"
          label="How much?"
          type="number"
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start">$</InputAdornment>,
            },
            htmlInput: { min: 0, step: "0.01", inputMode: "decimal" },
          }}
          error={Boolean(prompt.amount)}
          helperText={prompt.amount ?? " "}
          fullWidth
        />
        <TextField
          name="date"
          label="When?"
          type="date"
          inputRef={dateRef}
          slotProps={{ inputLabel: { shrink: true } }}
          error={Boolean(prompt.date)}
          helperText={prompt.date ?? " "}
          fullWidth
        />

        <Box>
          <Button type="submit" variant="contained" disabled={isPending}>
            {isPending ? "Adding..." : "Add transaction"}
          </Button>
        </Box>

        {/* Polite live region: a screen reader announces the result without
            stealing focus. */}
        <Box aria-live="polite" sx={{ minHeight: 24 }}>
          {state.status === "success" && state.message && (
            <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>
              {state.message}
            </Typography>
          )}
          {state.status === "error" && state.message && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {state.message}
            </Typography>
          )}
        </Box>
      </Stack>
    </Box>
  );
}

export default function AddTransactionForm() {
  const [state, formAction, isPending] = useActionState(
    addManualTransaction,
    INITIAL_ADD_TXN_STATE
  );

  return (
    <Box component="section" aria-labelledby="add-txn-heading">
      <Typography id="add-txn-heading" variant="h6" component="h2" sx={{ fontWeight: 600 }}>
        Add a transaction by hand
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5, mb: 2 }}>
        For cash or anything your bank missed. Optional, and it shows up in your
        spending right away.
      </Typography>

      <Fields
        key={state.successCount}
        state={state}
        formAction={formAction}
        isPending={isPending}
      />
    </Box>
  );
}
