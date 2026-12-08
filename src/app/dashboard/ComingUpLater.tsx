"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import BillItem from "./BillItem";

type Bill = {
  id: string;
  name: string;
  amount: number;
  due_date: string;
  recurrence: string;
  status: string;
};

// "Coming up later" is a quiet subsection at the foot of the Bills card, not a
// top-level section, so the daily dashboard stays to what's needed now. It holds
// bills due in a later calendar month (ADR-0018) and stays fully collapsed until
// opened, so paying a recurring bill this month doesn't surface next month as
// daily noise, while paying early is still one tap away. The count shows on the
// closed toggle so nothing relies on the user remembering what's inside (COGA).
export default function ComingUpLater({ bills, todayISO }: { bills: Bill[]; todayISO: string }) {
  const [open, setOpen] = useState(false);
  if (bills.length === 0) return null;

  const count = `${bills.length} ${bills.length === 1 ? "bill" : "bills"}`;

  return (
    <Box>
      {/* Divider separating the add/settings actions above from this disclosure. */}
      <Divider sx={{ mt: 0.5, mb: 0.5 }} />
      <Button
        variant="text"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        fullWidth
        endIcon={
          <ExpandMoreIcon
            sx={{ transition: "transform .2s ease", transform: open ? "rotate(180deg)" : "none" }}
          />
        }
        sx={{
          color: "text.primary",
          justifyContent: "space-between",
          textTransform: "none",
          fontWeight: 600,
          px: 1,
        }}
      >
        <Box component="span" sx={{ display: "inline-flex", alignItems: "baseline", gap: 1, minWidth: 0 }}>
          <span>Coming up later</span>
          <Typography
            component="span"
            variant="body2"
            sx={{ color: "text.secondary", fontWeight: 400, fontSize: "0.8125rem" }}
          >
            {count}
          </Typography>
        </Box>
      </Button>
      <Collapse in={open} unmountOnExit>
        <Typography variant="body2" sx={{ color: "text.secondary", px: 1, mt: 0.25, mb: 1.5 }}>
          Bills for a later month. They move into Bills when their month starts.
        </Typography>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {bills.map((bill) => (
            <BillItem key={bill.id} bill={bill} todayISO={todayISO} />
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}
