import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import IdleTimeout from "@/components/IdleTimeout";
import SpendingByCategory from "../SpendingByCategory";
import SpendingOverTime from "../SpendingOverTime";
import SpendingEmptyState from "../SpendingEmptyState";
import AddTransactionForm from "../AddTransactionForm";
import type { SpendingTxn } from "@/lib/spending";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Link from "@mui/material/Link";

// Reads happen in a server component with Row Level Security scoping every row
// to the signed-in user (ADR-0006). This screen only reads; it writes nothing.

type SpendingRow = SpendingTxn & { id: string };

// How far back the spending views look. Matches the 30-day import window so the
// screen never implies data that was never pulled.
const WINDOW_DAYS = 30;

function windowStartISO(days: number): string {
  const start = new Date();
  start.setDate(start.getDate() - days);
  return start.toISOString().slice(0, 10);
}

export default async function SpendingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: txnData } = await supabase
    .from("transactions")
    .select("id, amount, description, date")
    .gte("date", windowStartISO(WINDOW_DAYS))
    .order("date", { ascending: false });

  const txns = (txnData ?? []) as SpendingRow[];
  const hasSpending = txns.some((t) => Number(t.amount) > 0);

  return (
    <Container maxWidth="sm">
      {/* Signs the user out after 5 minutes of inactivity (see ADR-0009). */}
      <IdleTimeout timeoutMs={5 * 60 * 1000} />
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3, py: 6 }}>
        <Box>
          <Link href="/dashboard" sx={{ display: "inline-block", mb: 1 }}>
            &larr; Your money
          </Link>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
            Spending
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
            A calm look at the last {WINDOW_DAYS} days, with the math already done
            for you.
          </Typography>
        </Box>

        <Card>
          <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
            {hasSpending ? (
              <Stack spacing={4}>
                {/* Divider interleaved by hand: Stack's `divider` prop crashes
                    in this MUI build (see the note in the dashboard page). */}
                <SpendingByCategory txns={txns} />
                <Box sx={{ borderTop: 1, borderColor: "divider" }} />
                <SpendingOverTime txns={txns} />
              </Stack>
            ) : (
              <SpendingEmptyState />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
            <AddTransactionForm />
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
}
