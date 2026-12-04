"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createProject, updateProject, type ProjectInput } from "@/actions/projects";
import { PROJECT_STATUSES, PRIORITIES, type Client, type Service, type Profile } from "@/lib/types";
import { titleCase } from "@/lib/utils";

export function ProjectForm({
  clients,
  services,
  managers,
  initial,
  projectId,
  defaultClientId,
}: {
  clients: Pick<Client, "id" | "name" | "company_name">[];
  services: Service[];
  managers: Pick<Profile, "id" | "full_name">[];
  initial?: Partial<ProjectInput>;
  projectId?: string;
  defaultClientId?: string;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const input = Object.fromEntries(new FormData(e.currentTarget).entries()) as unknown as ProjectInput;
    const result = projectId ? await updateProject(projectId, input) : await createProject(input);
    setLoading(false);
    if (result.error) { setError(result.error); return; }
    toast("success", projectId ? "Project updated." : "Project created.");
    if (projectId) router.refresh();
    else router.push(`/projects/${(result as { id?: string }).id}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="name">Project Name *</Label>
          <Input id="name" name="name" required defaultValue={initial?.name ?? ""} />
        </div>
        <div>
          <Label htmlFor="client_id">Client *</Label>
          <Select id="client_id" name="client_id" required defaultValue={initial?.client_id ?? defaultClientId ?? ""}>
            <option value="">— Select client —</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.company_name ? `${c.name} — ${c.company_name}` : c.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="service_id">Service Category</Label>
          <Select id="service_id" name="service_id" defaultValue={initial?.service_id ?? ""}>
            <option value="">— Select service —</option>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="project_manager_id">Project Manager</Label>
          <Select id="project_manager_id" name="project_manager_id" defaultValue={initial?.project_manager_id ?? ""}>
            <option value="">— Unassigned —</option>
            {managers.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </Select>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-4">
        <div>
          <Label htmlFor="start_date">Start Date</Label>
          <Input id="start_date" name="start_date" type="date" defaultValue={initial?.start_date ?? ""} />
        </div>
        <div>
          <Label htmlFor="deadline">Deadline</Label>
          <Input id="deadline" name="deadline" type="date" defaultValue={initial?.deadline ?? ""} />
        </div>
        <div>
          <Label htmlFor="estimated_budget">Estimated Budget (USD)</Label>
          <Input id="estimated_budget" name="estimated_budget" type="number" min="0" step="any" defaultValue={initial?.estimated_budget ?? ""} />
        </div>
        <div>
          <Label htmlFor="final_price">Final Project Price (USD)</Label>
          <Input id="final_price" name="final_price" type="number" min="0" step="any" defaultValue={initial?.final_price ?? ""} />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-4">
        <div>
          <Label htmlFor="status">Status</Label>
          <Select id="status" name="status" defaultValue={initial?.status ?? "not_started"}>
            {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="priority">Priority</Label>
          <Select id="priority" name="priority" defaultValue={initial?.priority ?? "medium"}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="progress">Progress %</Label>
          <Input id="progress" name="progress" type="number" min="0" max="100" defaultValue={initial?.progress ?? "0"} />
        </div>
        <div>
          <Label htmlFor="currency">Currency</Label>
          <Select id="currency" name="currency" defaultValue={initial?.currency ?? "USD"}>
            {["USD", "EUR", "GBP", "AED", "PKR", "AUD", "CAD"].map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>
      </section>

      <section className="grid gap-4">
        <div>
          <Label htmlFor="description">Project Description</Label>
          <Textarea id="description" name="description" rows={3} defaultValue={initial?.description ?? ""} />
        </div>
        <div>
          <Label htmlFor="notes">Project Notes</Label>
          <Textarea id="notes" name="notes" rows={3} defaultValue={initial?.notes ?? ""} />
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={loading}>{projectId ? "Save changes" : "Create project"}</Button>
      </div>
    </form>
  );
}
