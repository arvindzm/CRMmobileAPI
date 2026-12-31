// Floating role-based assistant. Shown only to a signed-in user whose account
// the backend accepts (GET /chatbot/session); hidden on the login page.
// It does not change any existing page or dashboard.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Bot, Loader2, MessageCircle, Send, Trash2, X } from "lucide-react";
import { getChatSession, sendChatMessage, clearChatConversation, chatErrorMessage, exportChatReport } from "./chatbotApi";
import { downloadCsv, downloadXlsx, downloadPdf } from "./chatbotExport";

const HIDDEN_PATHS = ["/", "/login"];

const prettyKey = (k) =>
  String(k)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

// Field names (camelCase) are turned into labels; data used as a key (a project
// or status name such as "harika Paradise Phase -2") is shown exactly as written.
const isFieldName = (k) => /^[a-z][a-zA-Z0-9]*$/.test(String(k));
const labelOf = (k) => (isFieldName(k) ? prettyKey(k) : String(k));

// Internal fields (definitions, notes, paging bookkeeping) are never shown,
// even if an answer contains them.
const HIDDEN_KEYS = new Set(["definition", "note", "source", "scope", "matchedBy", "pageSize", "hasMore", "nextPage", "page", "totalPages", "projectFound", "needsClarification"]);
const visibleEntries = (obj) => Object.entries(obj).filter(([k]) => !HIDDEN_KEYS.has(k));

const isPlain = (v) => v === null || ["string", "number", "boolean"].includes(typeof v);
const show = (v) => (v === null || v === undefined || v === "" ? "—" : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v));

// Light formatting for **bold** and "* " bullets. Text is rendered as React
// text nodes (never as HTML).
function ReplyText({ text }) {
  const lines = String(text || "").split("\n");
  return (
    <div className="space-y-0.5">
      {lines.map((line, i) => {
        const bullet = /^\s*[*-]\s+/.test(line);
        const body = line.replace(/^\s*[*-]\s+/, "");
        const parts = body.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
        return (
          <p key={i} className={bullet ? "pl-3 -indent-3" : ""}>
            {bullet && "• "}
            {parts.map((p, j) => (/^\*\*[^*]+\*\*$/.test(p) ? <strong key={j}>{p.slice(2, -2)}</strong> : <span key={j}>{p}</span>))}
          </p>
        );
      })}
    </div>
  );
}

function DataTable({ rows }) {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r).filter((k) => !HIDDEN_KEYS.has(k) && isPlain(r[k]))))].slice(0, 8);
  if (!cols.length) return null;
  return (
    <div className="mt-1 max-h-64 overflow-auto rounded-lg border border-slate-200">
      <table className="min-w-full text-left text-xs">
        <thead className="sticky top-0 bg-slate-100 text-slate-600">
          <tr>{cols.map((c) => <th key={c} className="whitespace-nowrap px-2 py-1.5 font-semibold">{prettyKey(c)}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-100 odd:bg-white even:bg-slate-50">
              {cols.map((c) => <td key={c} className="whitespace-nowrap px-2 py-1.5 text-slate-700">{show(r[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DataView({ data, depth = 0 }) {
  if (isPlain(data)) return <span>{show(data)}</span>;
  if (Array.isArray(data)) {
    if (!data.length) return <p className="text-xs text-slate-500">No records.</p>;
    if (data.every(isPlain)) {
      return <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-700">{data.map((d, i) => <li key={i}>{show(d)}</li>)}</ul>;
    }
    return <DataTable rows={data.filter((d) => d && typeof d === "object")} />;
  }
  if (typeof data !== "object" || depth > 3) return null;
  const entries = visibleEntries(data);
  const plain = entries.filter(([, v]) => isPlain(v));
  const nested = entries.filter(([, v]) => !isPlain(v));
  return (
    <div className="space-y-2">
      {plain.length > 0 && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          {plain.map(([k, v]) => (
            <div key={k} className="contents">
              <span className="text-slate-500">{labelOf(k)}</span>
              <span className="font-medium text-slate-800">{show(v)}</span>
            </div>
          ))}
        </div>
      )}
      {nested.map(([k, v]) => (
        <div key={k}>
          <p className="mb-0.5 text-xs font-semibold text-slate-600">{labelOf(k)}</p>
          <DataView data={v} depth={depth + 1} />
        </div>
      ))}
    </div>
  );
}

// Download buttons for a report display (the server re-checks access).
function ReportDownload({ exportRef }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const run = async (kind) => {
    setBusy(kind);
    setErr("");
    try {
      const report = await exportChatReport(exportRef);
      if (kind === "csv") downloadCsv(report);
      else if (kind === "xlsx") await downloadXlsx(report);
      else await downloadPdf(report);
    } catch (e) {
      setErr(chatErrorMessage(e));
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-slate-500">Download:</span>
      {[["csv", "CSV"], ["xlsx", "Excel"], ["pdf", "PDF"]].map(([k, l]) => (
        <button
          key={k}
          type="button"
          disabled={Boolean(busy)}
          onClick={() => run(k)}
          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
        >
          {busy === k ? "…" : l}
        </button>
      ))}
      {err && <span className="text-rose-600">{err}</span>}
    </div>
  );
}

// The backend sends only what fits the question: "table" = requested records,
// "report" = a full result. A display without content is not rendered.
function DisplayBlock({ display }) {
  const rows = display.kind === "table" && Array.isArray(display.rows) ? display.rows.filter((r) => r && typeof r === "object") : null;
  if (rows && !rows.length) return null;
  if (!rows && (display.data === undefined || display.data === null)) return null;
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 p-2">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">{display.title}</p>
      {rows ? (
        <>
          {display.caption && <p className="mb-1 text-xs text-slate-500">{display.caption}</p>}
          <DataTable rows={rows} />
        </>
      ) : (
        <DataView data={display.data} />
      )}
      {display.exportRef && typeof display.exportRef.report === "string" && <ReportDownload exportRef={display.exportRef} />}
    </div>
  );
}

// Never render the same display twice in one answer.
function uniqueDisplays(displays) {
  const seen = new Set();
  return (Array.isArray(displays) ? displays : []).filter((d) => {
    if (!d || typeof d !== "object") return false;
    const key = JSON.stringify(d);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function ChatbotWidget() {
  const location = useLocation();
  const [session, setSession] = useState(null);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState("");
  const endRef = useRef(null);
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const hiddenHere = HIDDEN_PATHS.includes(location.pathname);

  // A different user signing in (or signing out) must not see the previous chat.
  const [chatOwnerToken, setChatOwnerToken] = useState(token);
  if (chatOwnerToken !== token) {
    setChatOwnerToken(token);
    setSession(null);
    setOpen(false);
    setMessages([]);
    setConversationId("");
    setError("");
  }

  // Load the session for the signed-in user (the backend decides the role).
  useEffect(() => {
    if (!token || hiddenHere) return undefined;
    let cancelled = false;
    getChatSession()
      .then((s) => { if (!cancelled) setSession(s); })
      .catch(() => { if (!cancelled) setSession(null); });
    return () => { cancelled = true; };
  }, [token, hiddenHere]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  const send = useCallback(
    async ({ text, suggestion }) => {
      const message = (text || "").trim();
      if ((!message && !suggestion) || loading) return;
      setError("");
      setMessages((m) => [...m, { role: "user", content: message || suggestion.label }]);
      setInput("");
      setLoading(true);
      try {
        const data = await sendChatMessage({ message, suggestionId: suggestion?.id, conversationId });
        setConversationId(data.conversationId || "");
        setMessages((m) => [...m, { role: "assistant", content: data.reply, displays: data.displays || [] }]);
        if (Array.isArray(data.suggestions)) setSession((s) => (s ? { ...s, suggestions: data.suggestions } : s));
      } catch (err) {
        if (err?.response?.status === 401 || err?.response?.status === 403) setSession(null);
        setError(chatErrorMessage(err));
        if (err?.response?.status === 404) setConversationId("");
      } finally {
        setLoading(false);
      }
    },
    [conversationId, loading],
  );

  const clear = async () => {
    const id = conversationId;
    setMessages([]);
    setConversationId("");
    setError("");
    if (id) {
      try { await clearChatConversation(id); } catch { /* the local view is already cleared */ }
    }
  };

  if (!session || hiddenHere || !token) return null;

  const maxLen = session.maxMessageLength || 1000;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open assistant"
          className="fixed bottom-5 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-300"
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="AucTech assistant"
          className="fixed inset-0 z-[60] flex flex-col bg-white shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[600px] sm:max-h-[calc(100vh-2.5rem)] sm:w-[400px] sm:rounded-2xl sm:border sm:border-slate-200"
        >
          <div className="flex items-center justify-between rounded-t-none bg-indigo-600 px-4 py-3 text-white sm:rounded-t-2xl">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              <div>
                <p className="text-sm font-semibold leading-tight">AucTech Assistant</p>
                <p className="text-[11px] leading-tight text-indigo-100">{session.role} · read-only</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={clear} disabled={loading || (!messages.length && !conversationId)} title="Clear conversation"
                className="rounded-md p-1.5 hover:bg-indigo-500 disabled:opacity-40">
                <Trash2 className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setOpen(false)} title="Close" className="rounded-md p-1.5 hover:bg-indigo-500">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-3 py-3">
            {messages.length === 0 && (
              <div className="rounded-xl bg-white p-3 text-sm text-slate-600 shadow-sm">
                Namaste{session.name ? ` ${session.name}` : ""}! Ask about the information your role can see. Hindi, Hinglish or English is fine.
                {!session.aiAvailable && <p className="mt-2 text-xs text-amber-700">The AI service is not configured; the suggestions below still work.</p>}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={m.role === "user"
                  ? "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-indigo-600 px-3 py-2 text-sm text-white"
                  : "max-w-[92%] space-y-2 rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-sm text-slate-800 shadow-sm"}>
                  {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : <ReplyText text={m.content} />}
                  {uniqueDisplays(m.displays).map((d, j) => <DisplayBlock key={j} display={d} />)}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
              </div>
            )}
            {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
            <div ref={endRef} />
          </div>

          {(session.suggestions || []).length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-3 py-2">
              {session.suggestions.map((s) => (
                <button key={s.id} type="button" disabled={loading} onClick={() => send({ suggestion: s })}
                  className="whitespace-nowrap rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs text-indigo-700 hover:bg-indigo-100 disabled:opacity-50">
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => { e.preventDefault(); send({ text: input }); }}
            className="flex items-end gap-2 border-t border-slate-200 bg-white p-3 sm:rounded-b-2xl"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, maxLen))}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send({ text: input }); } }}
              rows={1}
              placeholder="Type your question…"
              className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            <button type="submit" disabled={loading || !input.trim()} aria-label="Send"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
