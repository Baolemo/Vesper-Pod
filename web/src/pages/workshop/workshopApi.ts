import { api } from "../../api";

export interface WorkshopRevision {
  id?: number;
  revision: number;
  data: any;
  reason: string;
  aiSuggestions?: any[];
  declaration?: string;
  createdAt: string;
}

export interface OpenedProject {
  id: number;
  template: string;
  title: string;
  data: any;
  revisions: WorkshopRevision[];
}

export interface SaveArgs {
  childId: number;
  projectId: number | null;
  template: string;
  title: string;
  data: any;
  reason: string;
  declaration: string;
  aiSuggestions?: any[];
}

export async function saveWorkshopProject(args: SaveArgs): Promise<{ id: number; revision: number }> {
  const payload = {
    template: args.template,
    title: args.title,
    data: args.data,
    reason: args.reason,
    declaration: args.declaration,
    aiSuggestions: args.aiSuggestions ?? [],
  };
  if (args.projectId) {
    const res = await api<{ id: number; revision: number }>(`/api/projects/${args.projectId}`, {
      method: "PATCH",
      body: { title: payload.title, data: payload.data, reason: payload.reason, declaration: payload.declaration, aiSuggestions: payload.aiSuggestions },
    });
    return { id: res.id, revision: res.revision };
  }
  const res = await api<{ id: number }>(`/api/children/${args.childId}/projects`, { method: "POST", body: payload });
  return { id: res.id, revision: 1 };
}

export async function fetchWorkshopProject(id: number): Promise<OpenedProject> {
  const p = await api<OpenedProject>(`/api/projects/${id}`);
  return {
    id: p.id,
    template: p.template,
    title: p.title,
    data: p.data ?? {},
    revisions: Array.isArray(p.revisions) ? p.revisions : [],
  };
}

export function revisionTime(iso: string): string {
  return new Date(iso).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
