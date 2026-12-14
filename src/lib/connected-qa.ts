export interface QaCase { id: string; title: string; persona: string; steps: { action: string; expected: string }[] }
export interface QaAssignment {
  id: number; version: string; commit: string; environment: string;
  manifest: { briefing: string; changes: string[]; cases: QaCase[]; automation: { passed: number; total: number; tests: { name: string; class: string; status: string }[] } };
  runs: { id: number; case_id: string; status: string; tested_version: string; has_evidence: boolean }[];
}
export interface QaContext { product: string; build: { version: string; commit: string; environment: string }; tester: { id: number; name: string }; persona: { id: number; name: string }; csrf: string }
export interface QaLink { origin: string; tabId: number; runId: number; csrf: string; sessionId: string; testerId: number }
export async function qaRequest<T>(tabId: number, origin: string, path: string, data?: unknown, csrf?: string): Promise<T> {
  const tab = await chrome.tabs.get(tabId);
  if (!tab.url || new URL(tab.url).origin !== origin) throw new Error("Return to the connected application tab.");
  const [response] = await chrome.scripting.executeScript({
    target: { tabId },
    func: async (expectedOrigin, route, payload, token) => {
      if (location.origin !== expectedOrigin) throw new Error("Application origin changed");
      const res = await fetch("/api/v1/qa/" + route, {
        method: payload === null ? "GET" : "POST", credentials: "same-origin",
        headers: { Accept: "application/json", ...(payload !== null ? {"Content-Type":"application/json","X-CSRF-TOKEN":token ?? ""} : {}) },
        ...(payload !== null ? { body: JSON.stringify(payload) } : {}),
        redirect: "error",
      });
      if (!res.ok) throw new Error("QA API returned " + res.status);
      return await res.json();
    },
    args: [origin, path, data ?? null, csrf ?? ""],
  });
  if (!response?.result) throw new Error("QA API unavailable. Sign in to the application first.");
  return response.result as T;
}
export async function getQaLink(): Promise<QaLink | undefined> {
  const saved = await chrome.storage.session.get("connectedQaRun");
  return saved.connectedQaRun as QaLink | undefined;
}
export async function uploadQaEvidence(link: QaLink, blob: Blob): Promise<void> {
  const context = await qaRequest<QaContext>(link.tabId, link.origin, "context");
  if (context.tester.id !== link.testerId) throw new Error("Tester identity changed.");
  const form = new FormData();
  form.append("evidence", blob, "report.zip");
  const response = await fetch(link.origin + "/api/v1/qa/runs/" + link.runId + "/evidence", {
    method: "POST", credentials: "include", redirect: "error",
    headers: { Accept: "application/json", "X-CSRF-TOKEN": context.csrf }, body: form,
  });
  if (!response.ok) throw new Error("Evidence upload failed (" + response.status + "). Keep this report open and retry.");
}
