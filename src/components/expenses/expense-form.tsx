"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createExpense, type ExpenseInput } from "@/actions/finance";
import { PAYMENT_METHODS } from "@/lib/types";
import { titleCase } from "@/lib/utils";

export function AddExpenseDialog({
  categories,
  projects,
  defaultCurrency,
}: {
  categories: { id: string; name: string }[];
  projects: { id: string; name: string }[];
  defaultCurrency: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const input = Object.fromEntries(new FormData(e.currentTarget).entries()) as unknown as ExpenseInput;
    const result = await createExpense(input);
    setLoading(false);
    if (result?.error) { setError(result.error); return; }
    toast("success", "Expense recorded.");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Add Expense</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Add Expense" wide>
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ex-title">Expense Title *</Label>
              <Input id="ex-title" name="title" required placeholder="e.g. Figma licenses" />
            </div>
            <div>
              <Label htmlFor="ex-category">Category</Label>
              <Select id="ex-category" name="category_id" defaultValue="">
                <option value="">— None —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="ex-amount">Amount *</Label>
              <Input id="ex-amount" name="amount" type="number" min="0.01" step="any" required />
            </div>
            <div>
              <Label htmlFor="ex-currency">Currency</Label>
              <Select id="ex-currency" name="currency" defaultValue={defaultCurrency}>
                {["USD", "EUR", "GBP", "AED", "PKR", "AUD", "CAD"].map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="ex-rate">Exchange Rate to USD</Label>
              <Input id="ex-rate" name="exchange_rate" type="number" min="0" step="any" defaultValue="1" />
            </div>
            <div>
              <Label htmlFor="ex-date">Date</Label>
              <Input id="ex-date" name="expense_date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
            </div>
            <div>
              <Label htmlFor="ex-method">Payment Method</Label>
              <Select id="ex-method" name="method" defaultValue="cash">
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="ex-vendor">Vendor</Label>
              <Input id="ex-vendor" name="vendor" />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ex-project">Related Project</Label>
              <Select id="ex-project" name="project_id" defaultValue="">
                <option value="">— None —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ex-notes">Notes</Label>
              <Textarea id="ex-notes" name="notes" rows={2} />
            </div>
          </div>
          <div className="flex justify-end"><Button type="submit" loading={loading}>Save Expense</Button></div>
        </form>
      </Dialog>
    </>
  );
}

export function DeleteExpenseButton({ id }: { id: string }) {
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onDelete() {
    setBusy(true);
    const res = await deleteExpenseSafe(id);
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    toast("success", "Expense deleted.");
    router.refresh();
  }

  return (
    <Button variant="ghost" size="sm" loading={busy} onClick={onDelete} className="text-danger" aria-label="Delete expense">
      <Trash2Safe />
    </Button>
  );
}

import { deleteExpense } from "@/actions/finance";
import { Trash2 } from "lucide-react";

function deleteExpenseSafe(id: string) {
  return deleteExpense(id);
}

function Trash2Safe() {
  return <Trash2 className="h-3.5 w-3.5" />;
}
