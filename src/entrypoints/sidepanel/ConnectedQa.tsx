import { useState } from "react";
import { sendToBackground } from "@/lib/messaging";
import { DEFAULT_CAPTURE_CONFIG, type Session } from "@/lib/types";
import { getQaLink, qaRequest, type QaAssignment, type QaCase, type QaContext, type QaLink } from "@/lib/connected-qa";
import { Button } from "@/components/ui/button";

export default function ConnectedQa() {
  const [connection, setConnection] = useState<{ tabId: number; origin: string; context: QaContext }>();
  const [assignments, setAssignments] = useState<QaAssignment[]>([]);
  const [active, setActive] = useState<{ assignment: QaAssignment; test: QaCase; link: QaLink }>();
  const [steps, setSteps] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function perform(fn: () => Promise<void>) {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  async function connect() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url || !/^https?:/.test(tab.url)) throw new Error("Open and sign in to the application first.");
    const origin = new URL(tab.url).origin;
    const context = await qaRequest<QaContext>(tab.id, origin, "context");
    setAssignments(await qaRequest<QaAssignment[]>(tab.id, origin, "assignments/me"));
    setConnection({ tabId: tab.id, origin, context });
  }
  async function start(assignment: QaAssignment, test: QaCase) {
    if (!connection) return;
    if (await getQaLink()) throw new Error("Complete the previous connected recording first.");
    if (await sendToBackground<Session | null>({ type:"get-session" })) throw new Error("Close the existing recording first.");
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id !== connection.tabId) throw new Error("Return to the connected application tab.");
    const context = await qaRequest<QaContext>(connection.tabId, connection.origin, "context");
    if (context.tester.id !== connection.context.tester.id) throw new Error("Tester changed; reconnect.");
    const run = await qaRequest<{id:number}>(connection.tabId,connection.origin,"runs",{assignment_id:assignment.id,case_id:test.id},context.csrf);
    const session = await sendToBackground<Session>({type:"start-session",captureConfig:{...DEFAULT_CAPTURE_CONFIG,video:true,autoScreenshotOnInteraction:true}});
    const link = {tabId:connection.tabId,origin:connection.origin,csrf:context.csrf,runId:run.id,sessionId:session.id,testerId:context.tester.id};
    await chrome.storage.session.set({connectedQaRun:link});
    setActive({assignment,test,link}); setSteps([]); setNotes(""); setMessage("");
  }
  async function finish(status: string) {
    if (!active) return;
    const context = await qaRequest<QaContext>(active.link.tabId,active.link.origin,"context");
    if (context.tester.id !== active.link.testerId) throw new Error("Tester changed.");
    await qaRequest(active.link.tabId,active.link.origin,"runs/"+active.link.runId+"/result",{status,steps,notes},context.csrf);
    await sendToBackground({type:"stop-session"});
    setActive(undefined); setMessage("Result submitted. Review the recording and export to upload evidence."); 
  }
  return <div className="p-4 space-y-4 text-sm">
    <h1 className="text-lg font-semibold">Connected QA</h1>
    {error && <p role="alert" className="text-red-500">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!active && <Button disabled={busy} onClick={()=>void perform(connect)}>{connection?"Refresh assignments":"Connect to current application"}</Button>}
    {connection && <div className="border rounded p-3">
      <strong>{connection.context.product} · {connection.context.build.version}</strong>
      <p>{connection.context.build.environment} · {connection.context.tester.name}</p>
      <p>Current persona: {connection.context.persona.name}</p>
    </div>}
    {active ? <div className="space-y-3">
      <p>Release {active.assignment.version} · {active.test.persona}</p>
      <h2 className="font-semibold">{active.test.title}</h2>
      {active.test.steps.map((step,i)=><div key={i} className="border rounded p-3 space-y-2">
        <p>{i+1}. {step.action}</p><p>Expected: {step.expected}</p>
        <p>Result: {steps[i]??"Pending"}</p>
        {i===steps.length && !steps.includes("failed") && <div className="flex gap-2">
          <Button disabled={busy} onClick={()=>void perform(async()=>{await sendToBackground({type:"take-screenshot"});setSteps(s=>[...s,"passed"]);})}>Pass</Button>
          <Button disabled={busy} variant="outline" onClick={()=>void perform(async()=>{await sendToBackground({type:"take-screenshot"});setSteps(s=>[...s,"failed"]);})}>Fail</Button>
        </div>}
      </div>)}
      <textarea className="w-full border rounded p-2" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Actual outcome / blocker"/>
      <Button disabled={busy || !(steps.includes("failed")?notes.trim():steps.length===active.test.steps.length)} onClick={()=>void perform(()=>finish(steps.includes("failed")?"failed":"passed"))}>Submit result and review evidence</Button>
      <Button variant="outline" disabled={busy||!notes.trim()} onClick={()=>void perform(()=>finish("blocked"))}>Blocked</Button>
    </div> : assignments.map(a=><details key={a.id} className="border rounded p-3 space-y-2">
      <summary className="font-semibold">v{a.version} · {a.manifest.cases.length} manual tests</summary>
      <p>{a.manifest.briefing}</p>
      {connection?.context.build.version!==a.version && <p>Testing on a different version; actual build will be recorded separately.</p>}
      <ul>{a.manifest.changes.map((c,i)=><li key={i}>• {c}</li>)}</ul>
      <details><summary>Laravel tests: {a.manifest.automation.passed}/{a.manifest.automation.total} passed</summary>
        {a.manifest.automation.tests.map((t,i)=><p key={i}>{t.class}::{t.name} — {t.status}</p>)}
      </details>
      {a.manifest.cases.map(test=>{const run=a.runs.find(r=>r.case_id===test.id);return <div key={test.id} className="border-t pt-2">
        <p>{test.title}</p><p>{run?run.status+(run.has_evidence?" · evidence uploaded":" · evidence pending"):"Pending"}</p>
        <Button disabled={busy} onClick={()=>void perform(()=>start(a,test))}>{run?"Retest":"Start test"}</Button>
      </div>;})}
    </details>)}
  </div>;
}
