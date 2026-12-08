"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { editBill, deleteBill } from "./actions";
// Mark-paid lives in reminder-actions so a recurring bill rolls forward to its
// next due date when paid (T27). The security-owned actions.ts is left untouched.
import { markBillPaidAndRollForward, undoBillPaid } from "./reminder-actions";
import { cycleMonthLabel } from "@/lib/reminders";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SubmitButton from "./SubmitButton";
import {
  rowSx,
  tertiaryBtnSx,
  tertiaryDangerBtnSx,
  outlineChipSx,
  factsGridSx,
  UI,
} from "./uiStyles";

type Bill = {
  id: string;
  name: string;
  amount: number;
  due_date: string;
  recurrence: string;
  status: string;
};

function money(n: number) {
  return `$${n.toFixed(2)}`;
}

export default function BillItem({ bill, todayISO }: { bill: Bill; todayISO: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [recurrence, setRecurrence] = useState(bill.recurrence);
  const isPaid = bill.status === "paid";
  const isRecurring = bill.recurrence !== "none";
  // The satisfying "crossed off this month" moment for a recurring bill: name the
  // cycle the user just cleared, e.g. "Paid for December". A one-off bill has no
  // monthly cycle, so it keeps the plain "paid" tag. The check icon carries the
  // tick; the words carry the meaning, so nothing rests on color alone (WCAG 1.4.1).
  const paidLabel = isPaid && isRecurring ? `Paid for ${cycleMonthLabel(bill.due_date, todayISO)}` : "paid";

  async function handleSave(formData: FormData) {
    await editBill(formData);
    setEditing(false);
    router.refresh();
  }

  // The edit form replaces the row entirely, so it has no expand/collapse.
  if (editing) {
    return (
      <Card variant="outlined">
        <CardContent>
          <Box
            component="form"
            action={handleSave}
            sx={{ display: "flex", flexDirection: "column", gap: 2 }}
          >
            <input type="hidden" name="id" value={bill.id} />
            <TextField name="name" label="Bill name" defaultValue={bill.name} required fullWidth />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                name="amount"
                label="Amount"
                type="number"
                defaultValue={bill.amount}
                required
                fullWidth
                slotProps={{ htmlInput: { step: "0.01", min: "0" } }}
              />
              <TextField
                name="due_date"
                label="Due date"
                type="date"
                defaultValue={bill.due_date}
                required
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>
            <TextField
              name="recurrence"
              label="Repeats"
              select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value)}
              fullWidth
            >
              <MenuItem value="none">One time</MenuItem>
              <MenuItem value="weekly">Weekly</MenuItem>
              <MenuItem value="monthly">Monthly</MenuItem>
            </TextField>
            <Stack direction="row" spacing={1}>
              <Button type="submit" variant="contained" size="small">
                Save
              </Button>
              <Button type="button" size="small" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </Stack>
          </Box>
        </CardContent>
      </Card>
    );
  }

  // Clicking anywhere on the row (except a real control) toggles the drawer.
  function onRowClick(e: React.MouseEvent) {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    setOpen((o) => !o);
  }

  return (
    <Box sx={rowSx} onClick={onRowClick}>
      <Stack
        direction="row"
        spacing={1.5}
        sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography
              sx={{
                fontWeight: 600,
                // A gentle "crossed off" cue when paid, like ticking a recurring
                // task off a list. Kept soft (not a harsh strike) so it still
                // reads easily; the paid tag beside it states the meaning in words.
                ...(isPaid && { textDecoration: "line-through", color: "text.secondary" }),
              }}
            >
              {bill.name}
            </Typography>
            {isPaid ? (
              <Chip label={paidLabel} size="small" color="success" icon={<CheckCircleIcon />} sx={{ fontWeight: 500 }} />
            ) : (
              <Chip label="pending" size="small" variant="outlined" sx={outlineChipSx} />
            )}
          </Stack>
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 1 }}>
            <Box component="span" sx={{ fontWeight: 600 }}>
              {money(Number(bill.amount))}
            </Box>
            {" · due "}
            {bill.due_date}
            {bill.recurrence !== "none" ? ` · ${bill.recurrence}` : ""}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexShrink: 0 }}>
          {!isPaid && (
            <Box component="form" action={markBillPaidAndRollForward}>
              <input type="hidden" name="id" value={bill.id} />
              <Button
                type="submit"
                variant="contained"
                size="small"
                onClick={(e) => e.stopPropagation()}
              >
                Mark paid
              </Button>
            </Box>
          )}
          {isPaid && (
            // Undo a mistaken "mark paid" (T26). No time pressure: it stays here
            // for as long as the bill is paid, so a slip is always recoverable.
            <Box component="form" action={undoBillPaid}>
              <input type="hidden" name="id" value={bill.id} />
              <SubmitButton
                variant="text"
                size="small"
                pendingLabel="Undoing..."
                onClick={(e) => e.stopPropagation()}
                aria-label={`Undo marking ${bill.name} paid`}
              >
                Undo
              </SubmitButton>
            </Box>
          )}
          <IconButton
            size="small"
            aria-label={open ? "Hide bill details" : "Show bill details"}
            aria-expanded={open}
            onClick={(e) => {
              e.stopPropagation();
              setOpen((o) => !o);
            }}
            sx={{
              color: "text.secondary",
              transition: "transform .2s ease",
              transform: open ? "rotate(180deg)" : "none",
            }}
          >
            <ExpandMoreIcon />
          </IconButton>
        </Stack>
      </Stack>

      <Collapse in={open} unmountOnExit>
        <Box sx={{ mt: 1.75, pt: 1.75, borderTop: `1px solid ${UI.rowLine}` }}>
          <Box sx={factsGridSx}>
            {!isPaid && (
              <>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Reserved from safe to spend
                </Typography>
                <Typography variant="body2" sx={{ textAlign: "right" }}>
                  {money(Number(bill.amount))}
                </Typography>
              </>
            )}
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Repeats
            </Typography>
            <Typography variant="body2" sx={{ textAlign: "right" }}>
              {bill.recurrence === "none" ? "One time" : bill.recurrence}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Status
            </Typography>
            <Typography variant="body2" sx={{ textAlign: "right" }}>
              {bill.status}
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} sx={{ mt: 1.75, pt: 1.5, borderTop: `1px solid ${UI.rowLine}` }}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<EditOutlinedIcon />}
              sx={tertiaryBtnSx}
              onClick={(e) => {
                e.stopPropagation();
                setEditing(true);
              }}
            >
              Edit
            </Button>
            <Box component="form" action={deleteBill}>
              <input type="hidden" name="id" value={bill.id} />
              <SubmitButton
                variant="outlined"
                size="small"
                startIcon={<DeleteOutlineIcon />}
                sx={tertiaryDangerBtnSx}
                confirm={`Delete "${bill.name}"?`}
                onClick={(e) => e.stopPropagation()}
              >
                Delete
              </SubmitButton>
            </Box>
          </Stack>
        </Box>
      </Collapse>
    </Box>
  );
}
