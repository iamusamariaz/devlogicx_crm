"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission } from "@/lib/auth";

export interface LineItemInput {
  description: string;
  quantity: number;
  unit_price: number;
}

export interface InvoiceInput {
  client_id: string;
  project_id?: string;
  invoice_date?: string;
  due_date?: string;
  currency?: string;
  discount?: string;
  tax_rate?: string;
  notes?: string;
  terms?: string;
  items: LineItemInput[];
}

function computeTotals(items: LineItemInput[], discount: number, taxRate: number) {
  const subtotal = items.reduce((acc, it) => acc + it.quantity * it.unit_price, 0);
  const afterDiscount = Math.max(0, subtotal - discount);
  const total = afterDiscount * (1 + taxRate / 100);
  return { subtotal, total };
}

async function insertItems(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, invoiceId: string, items: LineItemInput[]) {
  await supabase.from("invoice_items").delete().eq("invoice_id", invoiceId);
  const rows = items
    .filter((it) => it.description.trim())
    .map((it, i) => ({
      invoice_id: invoiceId,
      description: it.description,
      quantity: it.quantity || 1,
      unit_price: it.unit_price || 0,
      position: i + 1,
    }));
  if (rows.length > 0) await supabase.from("invoice_items").insert(rows);
}

export async function createInvoice(input: InvoiceInput): Promise<{ error?: string; id?: string }> {
  const session = await assertPermission("invoices.manage");
  const supabase = await createSupabaseServerClient();

  const items = input.items.filter((it) => it.description.trim());
  if (items.length === 0) return { error: "Add at least one line item." };

  const discount = Number(input.discount ?? 0) || 0;
  const taxRate = Number(input.tax_rate ?? 0) || 0;
  const { subtotal, total } = computeTotals(items, discount, taxRate);

  const { data: number, error: rpcError } = await supabase.rpc("next_invoice_number");
  if (rpcError) return { error: `Failed to generate invoice number: ${rpcError.message}` };

  const { data, error } = await supabase
    .from("invoices")
    .insert({
      invoice_number: number,
      client_id: input.client_id,
      project_id: input.project_id || null,
      invoice_date: input.invoice_date || new Date().toISOString().slice(0, 10),
      due_date: input.due_date || null,
      currency: input.currency || "USD",
      discount,
      tax_rate: taxRate,
      subtotal,
      total,
      amount_paid: 0,
      status: "draft",
      notes: input.notes || null,
      terms: input.terms || null,
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  await insertItems(supabase, data.id, items);
  await supabase.from("activity_logs").insert({
    user_id: session.userId, action: "created", entity_type: "invoice", entity_id: data.id,
    metadata: { invoice_number: number },
  });

  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  return { id: data.id };
}

export async function updateInvoice(id: string, input: InvoiceInput): Promise<{ error?: string }> {
  await assertPermission("invoices.manage");
  const supabase = await createSupabaseServerClient();

  const { data: existing } = await supabase.from("invoices").select("status, amount_paid").eq("id", id).single();
  if (!existing) return { error: "Invoice not found." };
  if ((existing as { status: string }).status !== "draft") {
    return { error: "Only draft invoices can be edited. Cancel it and create a new one instead." };
  }

  const items = input.items.filter((it) => it.description.trim());
  if (items.length === 0) return { error: "Add at least one line item." };

  const discount = Number(input.discount ?? 0) || 0;
  const taxRate = Number(input.tax_rate ?? 0) || 0;
  const { subtotal, total } = computeTotals(items, discount, taxRate);

  const { error } = await supabase
    .from("invoices")
    .update({
      client_id: input.client_id,
      project_id: input.project_id || null,
      invoice_date: input.invoice_date || new Date().toISOString().slice(0, 10),
      due_date: input.due_date || null,
      currency: input.currency || "USD",
      discount,
      tax_rate: taxRate,
      subtotal,
      total,
      notes: input.notes || null,
      terms: input.terms || null,
    })
    .eq("id", id);
  if (error) return { error: error.message };

  await insertItems(supabase, id, items);
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  return {};
}

export async function setInvoiceStatus(id: string, status: string): Promise<{ error?: string }> {
  await assertPermission("invoices.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("invoices").update({ status: status as "sent" }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  return {};
}

export async function deleteInvoice(id: string): Promise<{ error?: string }> {
  await assertPermission("invoices.manage");
  const supabase = await createSupabaseServerClient();
  const { data: inv } = await supabase.from("invoices").select("amount_paid").eq("id", id).single();
  if (Number((inv as { amount_paid: number } | null)?.amount_paid ?? 0) > 0) {
    return { error: "Invoices with recorded payments cannot be deleted." };
  }
  const { error } = await supabase.from("invoices").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/invoices");
  return {};
}

export async function recordPayment(
  invoiceId: string,
  input: { amount: string; method: string; paid_at: string; reference?: string; notes?: string; exchange_rate?: string }
): Promise<{ error?: string }> {
  const session = await assertPermission("payments.manage");
  const supabase = await createSupabaseServerClient();

  const { data: inv } = await supabase.from("invoices").select("id, client_id, currency, total, amount_paid, status").eq("id", invoiceId).single();
  if (!inv) return { error: "Invoice not found." };
  const invoice = inv as unknown as { client_id: string; currency: string; total: number; amount_paid: number; status: string };

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Payment amount must be positive." };

  const balance = Number(invoice.total) - Number(invoice.amount_paid);
  if (amount > balance + 0.001) return { error: `Payment exceeds balance due (${balance.toFixed(2)}).` };

  const { error } = await supabase.from("payments").insert({
    invoice_id: invoiceId,
    client_id: invoice.client_id,
    amount,
    currency: invoice.currency,
    exchange_rate: Number(input.exchange_rate ?? 1) || 1,
    method: (input.method as "bank_transfer") || "bank_transfer",
    paid_at: input.paid_at || new Date().toISOString().slice(0, 10),
    reference: input.reference || null,
    notes: input.notes || null,
    created_by: session.userId,
  });
  if (error) return { error: error.message };

  const newPaid = Number(invoice.amount_paid) + amount;
  const newStatus = newPaid >= Number(invoice.total) - 0.001 ? "paid" : "partially_paid";
  await supabase.from("invoices").update({ amount_paid: newPaid, status: newStatus }).eq("id", invoiceId);

  await supabase.from("client_activities").insert({
    client_id: invoice.client_id, type: "system", subject: "Payment received",
    description: `Payment of ${amount} ${invoice.currency} recorded`, created_by: session.userId,
  });

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  return {};
}

export interface ExpenseInput {
  title: string;
  category_id?: string;
  amount: string;
  currency?: string;
  exchange_rate?: string;
  expense_date?: string;
  method?: string;
  vendor?: string;
  project_id?: string;
  notes?: string;
}

export async function createExpense(input: ExpenseInput): Promise<{ error?: string }> {
  const session = await assertPermission("expenses.manage");
  const supabase = await createSupabaseServerClient();
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Amount must be positive." };

  const { error } = await supabase.from("expenses").insert({
    title: input.title,
    category_id: input.category_id || null,
    amount,
    currency: input.currency || "USD",
    exchange_rate: Number(input.exchange_rate ?? 1) || 1,
    expense_date: input.expense_date || new Date().toISOString().slice(0, 10),
    method: (input.method as "cash") || "cash",
    vendor: input.vendor || null,
    project_id: input.project_id || null,
    notes: input.notes || null,
    created_by: session.userId,
  });
  if (error) return { error: error.message };
  revalidatePath("/expenses");
  revalidatePath("/dashboard");
  return {};
}

export async function deleteExpense(id: string): Promise<{ error?: string }> {
  await assertPermission("expenses.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/expenses");
  return {};
}
