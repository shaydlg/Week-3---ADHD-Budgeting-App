"use client";

import { useState } from "react";
import { removeLinkedAccount } from "./plaid-actions";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import SubmitButton from "./SubmitButton";
import {
  rowSx,
  tertiaryDangerBtnSx,
  outlineChipSx,
  factsGridSx,
  UI,
} from "./uiStyles";

type Account = {
  id: string;
  bank_name: string;
  account_name: string | null;
  balance: number | null;
  account_subtype: string | null;
};

function money(n: number) {
  return `$${n.toFixed(2)}`;
}

// One connected bank account. Collapsed, it shows only the balance and a
// chevron; expanding reveals the details and the Remove action, so a rarely
// used, destructive control stays out of the way of an accidental tap.
export default function AccountRow({ account }: { account: Account }) {
  const [open, setOpen] = useState(false);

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
            <Typography sx={{ fontWeight: 600 }} noWrap>
              {account.bank_name}
            </Typography>
            {account.account_subtype && (
              <Chip label={account.account_subtype} size="small" variant="outlined" sx={outlineChipSx} />
            )}
          </Stack>
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 1, fontWeight: 600 }}>
            {account.balance != null ? money(Number(account.balance)) : "—"}
          </Typography>
        </Box>

        <IconButton
          size="small"
          aria-label={open ? "Hide account details" : "Show account details"}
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

      <Collapse in={open} unmountOnExit>
        <Box sx={{ mt: 1.75, pt: 1.75, borderTop: `1px solid ${UI.rowLine}` }}>
          <Box sx={factsGridSx}>
            {account.account_name && (
              <>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Account
                </Typography>
                <Typography variant="body2" sx={{ textAlign: "right" }}>
                  {account.account_name}
                </Typography>
              </>
            )}
            {account.account_subtype && (
              <>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Type
                </Typography>
                <Typography variant="body2" sx={{ textAlign: "right" }}>
                  {account.account_subtype}
                </Typography>
              </>
            )}
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Balance
            </Typography>
            <Typography variant="body2" sx={{ textAlign: "right" }}>
              {account.balance != null ? money(Number(account.balance)) : "—"}
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} sx={{ mt: 1.75, pt: 1.5, borderTop: `1px solid ${UI.rowLine}` }}>
            <Box component="form" action={removeLinkedAccount}>
              <input type="hidden" name="id" value={account.id} />
              <SubmitButton
                variant="outlined"
                size="small"
                startIcon={<DeleteOutlineIcon />}
                sx={tertiaryDangerBtnSx}
                confirm="Remove this account and its imported transactions?"
                onClick={(e) => e.stopPropagation()}
              >
                Remove account
              </SubmitButton>
            </Box>
          </Stack>
        </Box>
      </Collapse>
    </Box>
  );
}
