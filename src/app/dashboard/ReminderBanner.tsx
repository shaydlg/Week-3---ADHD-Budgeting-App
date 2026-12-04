// The calm reminder cards at the top of the dashboard (T24).
//
// This is a server component: page.tsx works out which reminders to show (using
// the tested rules in src/lib/reminders.ts) and hands them here as plain data.
// Each card's buttons are real <form> + server action, so they work without any
// client JavaScript and are fully keyboard- and screen-reader-operable.
//
// Tone is deliberate (COGA "Content Usable"): a reminder nudges, it never scolds.
// Even an overdue bill is worded kindly, and nothing uses alarm-red.

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import SubmitButton from "./SubmitButton";
import { UI } from "./uiStyles";
import { dismissReminder, markBillPaidAndRollForward } from "./reminder-actions";
import type { Reminder } from "@/lib/reminders";

function money(n: number) {
  return `$${n.toFixed(2)}`;
}

// "2026-12-10" -> "Dec 10". Parsed in UTC so the day never drifts by timezone.
function friendlyDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// A short, calm message for each situation. Never shaming, never urgent-red.
// The primary line states the fact; an optional secondary line reassures.
function reminderText(r: Reminder): { primary: string; secondary?: string } {
  const { name, amount, due_date } = r.bill;
  const amt = money(Number(amount));
  if (r.tone === "today") {
    return { primary: `${name} (${amt}) is due today.` };
  }
  if (r.tone === "overdue") {
    const days = Math.abs(r.daysUntilDue);
    const when = days === 1 ? "yesterday" : `${days} days ago`;
    return {
      primary: `${name} (${amt}) was due ${when}.`,
      secondary: "No stress, you can handle it when you're ready.",
    };
  }
  const days = r.daysUntilDue;
  const when = days === 1 ? "tomorrow" : `in ${days} days`;
  return { primary: `Heads up: ${name} (${amt}) is due ${when}, on ${friendlyDate(due_date)}.` };
}

export default function ReminderBanner({ reminders }: { reminders: Reminder[] }) {
  if (reminders.length === 0) return null;

  return (
    <Box
      component="section"
      aria-labelledby="reminders-heading"
      sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}
    >
      <Typography
        id="reminders-heading"
        variant="overline"
        component="h2"
        sx={{ color: "primary.dark", display: "flex", alignItems: "center", gap: 0.75 }}
      >
        <NotificationsNoneIcon fontSize="small" aria-hidden="true" />
        Reminders
      </Typography>

      {reminders.map((r) => {
        // One calm light-teal card (per design direction). Meaning never rides on
        // color alone: the sentence itself says what's going on.
        return (
          <Box
            key={`${r.bill.id}:${r.bill.due_date}`}
            sx={{
              border: `1px solid ${UI.heroBorder}`,
              borderRadius: "8px",
              p: 2,
              bgcolor: UI.reminderBg,
            }}
          >
            {(() => {
              const text = reminderText(r);
              return (
                <>
                  <Typography variant="body2" sx={{ color: "primary.dark", fontWeight: 600 }}>
                    {text.primary}
                  </Typography>
                  {text.secondary && (
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                      {text.secondary}
                    </Typography>
                  )}
                </>
              );
            })()}

            <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: "wrap", gap: 1 }}>
              {/* Primary action the reminder invites: pay it (and roll a recurring
                  bill forward). One clear next step. */}
              <Box component="form" action={markBillPaidAndRollForward}>
                <input type="hidden" name="id" value={r.bill.id} />
                <SubmitButton variant="contained" size="small">
                  Mark paid
                </SubmitButton>
              </Box>
              {/* Secondary: wave this reminder away for now. */}
              <Box component="form" action={dismissReminder}>
                <input type="hidden" name="bill_id" value={r.bill.id} />
                <input type="hidden" name="due_date" value={r.bill.due_date} />
                <SubmitButton
                  variant="text"
                  size="small"
                  aria-label={`Dismiss the reminder for ${r.bill.name}`}
                >
                  Dismiss
                </SubmitButton>
              </Box>
            </Stack>
          </Box>
        );
      })}
    </Box>
  );
}
