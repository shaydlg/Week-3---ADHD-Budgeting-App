"use client";

// Reminder settings (T25): turn reminders off, choose how many days ahead to
// start, and cap how many show at once. Three small dials, one Save.
//
// Follows the same open/close pattern as AddBillForm so the dashboard stays
// predictable (COGA: consistent, familiar controls). Saving writes to the
// database via the saveReminderSettings server action; the values are normalized
// server-side by clampSettings, so the form can stay simple.

import { useState } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import FormControlLabel from "@mui/material/FormControlLabel";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import TuneIcon from "@mui/icons-material/Tune";
import SubmitButton from "./SubmitButton";
import { saveReminderSettings } from "./reminder-actions";
import { ghostBtnSx } from "./uiStyles";
import { SHOW_ALL_PER_WEEK, type ReminderSettings as Settings } from "@/lib/reminders";

export default function ReminderSettings({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(settings.enabled);

  // The "Show at most" select only offers 1, 2, 3, or "Show all". Map whatever is
  // stored to one of those so the dropdown always shows a real choice: anything
  // above 3 means the cap is effectively off, so it reads as "Show all".
  const maxValue = [1, 2, 3].includes(settings.maxPerWeek)
    ? String(settings.maxPerWeek)
    : String(SHOW_ALL_PER_WEEK);

  async function handleSave(formData: FormData) {
    await saveReminderSettings(formData);
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <Button
        variant="outlined"
        sx={ghostBtnSx}
        startIcon={<TuneIcon />}
        onClick={() => setOpen(true)}
      >
        Reminder settings
      </Button>
    );
  }

  return (
    <Box
      component="form"
      action={handleSave}
      sx={{ display: "flex", flexDirection: "column", gap: 2 }}
    >
      <FormControlLabel
        control={
          <Switch
            name="enabled"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
        }
        label="Remind me about upcoming bills"
      />

      {/* These two keep their values even while reminders are off, so turning
          reminders back on restores your timing. When off, they simply don't do
          anything yet, and the note below says so in plain words. */}
      <TextField
        name="lead_days"
        label="Start reminding me"
        select
        defaultValue={String(settings.leadDays)}
        fullWidth
        helperText="How early the first reminder appears."
      >
        <MenuItem value="1">1 day before it&apos;s due</MenuItem>
        <MenuItem value="2">2 days before</MenuItem>
        <MenuItem value="3">3 days before</MenuItem>
        <MenuItem value="5">5 days before</MenuItem>
        <MenuItem value="7">1 week before</MenuItem>
      </TextField>

      <TextField
        name="max_per_week"
        label="Show at most"
        select
        defaultValue={maxValue}
        fullWidth
        helperText="So reminders never pile up. Choose Show all to see every one."
      >
        <MenuItem value="1">1 reminder at a time</MenuItem>
        <MenuItem value="2">2 at a time</MenuItem>
        <MenuItem value="3">3 at a time</MenuItem>
        <MenuItem value={String(SHOW_ALL_PER_WEEK)}>Show all</MenuItem>
      </TextField>

      {!enabled && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Reminders are off, so you won&apos;t be nudged. Your timing above is kept
          for whenever you turn them back on.
        </Typography>
      )}

      <Stack direction="row" spacing={1}>
        <SubmitButton variant="contained" size="large" pendingLabel="Saving...">
          Save settings
        </SubmitButton>
        <Button type="button" size="large" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </Stack>
    </Box>
  );
}
