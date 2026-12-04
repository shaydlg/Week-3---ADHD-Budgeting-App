import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  totalSpent as calcTotalSpent,
  spendableBalance as calcSpendable,
  upcomingBills as calcUpcomingBills,
  upcomingBillsTotal as calcUpcomingBillsTotal,
  safeToSpend as calcSafeToSpend,
} from "@/lib/budget";
import {
  refreshTransactions,
  connectSandboxBank,
  disconnectAllBanks,
} from "./plaid-actions";
import AddBillForm from "./AddBillForm";
import BillItem from "./BillItem";
import AccountRow from "./AccountRow";
import DashboardSection from "./DashboardSection";
import RefreshButton from "./RefreshButton";
import ConnectBankButton from "./ConnectBankButton";
import SubmitButton from "./SubmitButton";
import SignOutButton from "@/components/SignOutButton";
import IdleTimeout from "@/components/IdleTimeout";
import Logo from "@/components/Logo";
import { UI } from "./uiStyles";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Button from "@mui/material/Button";

type Account = {
  id: string;
  bank_name: string;
  account_name: string | null;
  balance: number | null;
  account_subtype: string | null;
};

type Txn = {
  id: string;
  description: string | null;
  amount: number;
  date: string;
};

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

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: accountsData }, { data: txnData }, { data: billsData }] =
    await Promise.all([
      supabase.from("linked_accounts").select("*").order("created_at"),
      supabase
        .from("transactions")
        .select("*")
        .order("date", { ascending: false })
        .limit(15),
      supabase.from("bills").select("*").order("due_date", { ascending: true }),
    ]);

  const accounts = (accountsData ?? []) as Account[];
  const txns = (txnData ?? []) as Txn[];
  // Unpaid bills first, then paid, keeping each group in due-date order (the DB
  // already sorts by due_date). This keeps still-to-pay bills in the preview so
  // the ones that need action are never hidden behind "Show all".
  const bills = ((billsData ?? []) as Bill[])
    .slice()
    .sort((a, b) => Number(a.status === "paid") - Number(b.status === "paid"));
  // Budget math now lives in src/lib/budget.ts so it can be unit-tested.
  const totalSpent = calcTotalSpent(txns);
  const spendable = calcSpendable(accounts);
  const upcomingBills = calcUpcomingBills(bills);
  const upcomingBillsTotal = calcUpcomingBillsTotal(bills);
  const safeToSpend = calcSafeToSpend(accounts, bills);

  return (
    <Container maxWidth="sm">
      {/* Signs the user out after 5 minutes of inactivity (see ADR-0009). */}
      <IdleTimeout timeoutMs={5 * 60 * 1000} />
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3, py: 6 }}>
        {/* Brand bar: the Steadyspend logo and the sign-out control. */}
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
          <Logo />
          <SignOutButton />
        </Stack>
        {/* Page title and who is signed in. */}
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
            Your money
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
            Signed in as {user.email}
          </Typography>
        </Box>

        {/* SAFE TO SPEND: the hero of the dashboard. A defined teal panel lifts
            the one number that matters above the neutral sections below. */}
        <Card
          elevation={0}
          sx={{
            bgcolor: UI.heroBg,
            border: `1.5px solid ${UI.heroBorder}`,
            borderRadius: "12px",
          }}
        >
          <CardContent sx={{ py: { xs: 3, sm: 3.5 }, px: { xs: 3, sm: 3 } }}>
            <Typography variant="overline" sx={{ color: "primary.dark", display: "block" }}>
              Safe to spend
            </Typography>
            <Typography
              variant="h3"
              sx={{
                my: 0.5,
                color: safeToSpend >= 0 ? "primary.main" : "warning.main",
              }}
            >
              {money(safeToSpend)}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {money(spendable)} in checking &minus; {money(upcomingBillsTotal)} in bills
            </Typography>
            {safeToSpend < 0 && (
              <Typography variant="body2" sx={{ color: "warning.main", mt: 1.5, fontWeight: 600 }}>
                Things are a little tight right now. That happens, and you can pick
                it back up anytime.
              </Typography>
            )}
          </CardContent>
        </Card>

        {/* ACCOUNTS (shown before bills, the standard bank-app order) */}
        <DashboardSection
          title="Accounts"
          subline={accounts.length > 0 ? `${accounts.length} total` : "none connected"}
          previewCount={1}
          empty={
            accounts.length === 0 ? (
              <Typography color="text.secondary">
                No bank connected yet. Connect one to track spending automatically.
              </Typography>
            ) : undefined
          }
          footer={
            <>
              <ConnectBankButton />
              {process.env.PLAID_ENV === "sandbox" && (
                <form action={connectSandboxBank}>
                  <Button type="submit" size="small" variant="text">
                    Or load a sandbox test bank
                  </Button>
                </form>
              )}
              {accounts.length > 0 && (
                <form action={disconnectAllBanks}>
                  <SubmitButton
                    size="small"
                    variant="text"
                    color="error"
                    confirm="Disconnect all banks and delete imported transactions? Bills and anything you added by hand will stay."
                  >
                    Disconnect all banks
                  </SubmitButton>
                </form>
              )}
            </>
          }
        >
          {accounts.map((a) => (
            <AccountRow key={a.id} account={a} />
          ))}
        </DashboardSection>

        {/* RECENT SPENDING */}
        <DashboardSection
          title="Recent spending"
          subline={txns.length > 0 ? money(totalSpent) : "none yet"}
          headerAction={
            <form action={refreshTransactions}>
              <RefreshButton />
            </form>
          }
          previewCount={3}
          gap={0}
          empty={
            txns.length === 0 ? (
              <Typography color="text.secondary">
                No transactions yet. Connect a bank, then refresh.
              </Typography>
            ) : undefined
          }
        >
          {txns.map((t, i) => (
            <Box
              key={t.id}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                py: 1.2,
                borderTop: i > 0 ? 1 : 0,
                borderColor: "divider",
              }}
            >
              <Typography
                variant="caption"
                sx={{ minWidth: 76, flexShrink: 0, color: "text.secondary" }}
              >
                {t.date}
              </Typography>
              <Typography color="text.secondary" sx={{ flexGrow: 1, minWidth: 0 }} noWrap>
                {t.description ?? "Transaction"}
              </Typography>
              <Typography sx={{ fontWeight: 600, flexShrink: 0 }}>
                {money(Number(t.amount))}
              </Typography>
            </Box>
          ))}
        </DashboardSection>

        {/* BILLS */}
        <DashboardSection
          title="Bills"
          subline={upcomingBills.length > 0 ? `${upcomingBills.length} upcoming` : "none upcoming"}
          previewCount={2}
          empty={
            bills.length === 0 ? (
              <Typography color="text.secondary">No bills yet. Add one below.</Typography>
            ) : undefined
          }
          footer={<AddBillForm />}
        >
          {bills.map((bill) => (
            <BillItem key={bill.id} bill={bill} />
          ))}
        </DashboardSection>
      </Box>
    </Container>
  );
}
