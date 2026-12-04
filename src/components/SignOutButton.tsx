"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";

export default function SignOutButton() {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  // A tertiary (outlined, neutral) button carrying just the logout icon. It is
  // icon-only, so an aria-label gives it an accessible name and the tooltip
  // shows the same word on hover/focus (WCAG 2.2: Name, Role, Value).
  return (
    <Tooltip title="Sign out">
      <Button
        onClick={handleSignOut}
        aria-label="Sign out"
        variant="outlined"
        sx={{
          minWidth: 0,
          px: 1,
          color: "text.secondary",
          borderColor: "divider",
          "&:hover": { borderColor: "text.disabled", bgcolor: "action.hover" },
        }}
      >
        <LogoutOutlinedIcon fontSize="small" />
      </Button>
    </Tooltip>
  );
}
