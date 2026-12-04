import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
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
import ReminderBanner from "./ReminderBanner";
import ReminderSettings from "./ReminderSettings";
import { selectReminders } from "@/lib/reminders";
import { getReminderState } from "@/lib/reminder-data";
import AccountRow from "./AccountRow";
import DashboardSection from "./DashboardSection";
import RefreshButton from "./RefreshButton";
import ConnectBankButton from "./ConnectBankButton";
import SpendingPreviewCard from "./SpendingPreviewCard";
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

  // The spending views look back 30 days; the same window feeds the summary and
  // the recent list, so their totals and timeframe always agree.
  const spendingSince = new Date();
  spendingSince.setDate(spendingSince.getDate() - 30);
  const spendingSinceISO = spendingSince.toISOString().slice(0, 10);

  const [{ data: accountsData }, { data: txnData }, { data: billsData }] =
    await Promise.all([
      supabase.from("linked_accounts").select("*").order("created_at"),
      supabase
        .from("transactions")
        .select("*")
        .gte("date", spendingSinceISO)
        .order("date", { ascending: false })
        .limit(100),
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
  const spendable = calcSpendable(accounts);
  const upcomingBills = calcUpcomingBills(bills);
  const upcomingBillsTotal = calcUpcomingBillsTotal(bills);
  const safeToSpend = calcSafeToSpend(accounts, bills);

  // Reminders (Epic 4, ADR-0017): the rules live in src/lib/reminders.ts and the
  // user's settings/dismissals are read here. "Today" is the server's UTC date,
  // which matches how bill due dates are stored.
  const todayISO = new Date().toISOString().slice(0, 10);
  const { settings: reminderSettings, dismissedKeys } = await getReminderState(user.id);
  const reminders = selectReminders(bills, reminderSettings, todayISO, dismissedKeys);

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
        {/* Page title. */}
        <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
          Your money
        </Typography>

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
              {money(spendable)} in checking - {money(upcomingBillsTotal)} in bills
            </Typography>
            {safeToSpend < 0 && (
              <Typography variant="body2" sx={{ color: "warning.main", mt: 1.5, fontWeight: 600 }}>
                Things are a little tight right now. That happens, and you can pick
                it back up anytime.
              </Typography>
            )}
          </CardContent>
        </Card>

        {/* Section order is ADHD-first: the answer (safe to spend, above), then
            what needs action now (reminders), then what protects you (bills),
            then insight (where money went), then the detail behind it (recent
            spending), then setup you rarely revisit (accounts). */}

        {/* REMINDERS: calm, dismissable nudges for bills due soon (T24). Renders
            nothing when there's nothing to nudge about. */}
        <ReminderBanner reminders={reminders} />

        {/* BILLS: surfaced high so obligations are never out of sight. */}
        <DashboardSection
          title="Bills"
          subline={upcomingBills.length > 0 ? `${upcomingBills.length} upcoming` : "none upcoming"}
          previewCount={2}
          empty={
            bills.length === 0 ? (
              <Typography color="text.secondary">No bills yet. Add one below.</Typography>
            ) : undefined
          }
          footer={
            <>
              <AddBillForm />
              <ReminderSettings settings={reminderSettings} />
            </>
          }
        >
          {bills.map((bill) => (
            <BillItem key={bill.id} bill={bill} />
          ))}
        </DashboardSection>

        {/* SPENDING: one place for the money that went out in the last 30 days.
            The lead summarises it (and links to the full breakdown); the list is
            the detail. Both use the same 30-day window, so they never disagree. */}
        <DashboardSection
          title="Spending"
          subline="Last 30 days"
          headerAction={
            <form action={refreshTransactions}>
              <RefreshButton />
            </form>
          }
          lead={txns.length > 0 ? <SpendingPreviewCard txns={txns} /> : undefined}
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

        {/* ACCOUNTS: setup and balances you rarely need to flip through, so last. */}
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
      </Box>
    </Container>
  );
}
