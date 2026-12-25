import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessageCircle, Plus, ScanSearch, Send, Trash2 } from 'lucide-react';
import client, { asArray, dataOf, errorMessage, fmtDateOnly } from '../api/client';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, PageHeader, Spinner } from '../components/common/ui';
import { MessageBubble, SUGGESTED_QUESTIONS, TypingIndicator } from '../components/chatbot/ChatWidgets';

export default function Chat() {
  const [searchParams] = useSearchParams();
  const detectionId = searchParams.get('detectionId');
  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const scrollRef = useRef(null);
  const detectionHandled = useRef(false);

  const loadSessions = useCallback(async () => {
    try {
      const res = await client.get('/chat/sessions', { params: { page: 1, limit: 50, sort: 'updatedAt', order: 'desc' } });
      const list = asArray(dataOf(res));
      setSessions(list);
      return list;
    } catch (err) {
      setError(errorMessage(err, 'Could not load your conversations.'));
      return [];
    } finally { setLoadingSessions(false); }
  }, []);

  const loadMessages = useCallback(async (sessionId) => {
    setLoadingMessages(true);
    try {
      const res = await client.get(`/chat/sessions/${sessionId}/messages`);
      setMessages(asArray(dataOf(res)));
    } catch (err) {
      setError(errorMessage(err, 'Could not load this conversation.'));
      setMessages([]);
    } finally { setLoadingMessages(false); }
  }, []);

  const createSession = useCallback(async (forDetectionId) => {
    const payload = {};
    if (forDetectionId) payload.detectionId = Number(forDetectionId);
    const res = await client.post('/chat/sessions', payload);
    const session = dataOf(res)?.session || dataOf(res);
    setSessions((prev) => [session, ...prev.filter((s) => s.id !== session.id)]);
    setActiveId(session.id);
    setMessages([]);
    return session;
  }, []);

  useEffect(() => {
    (async () => {
      const list = await loadSessions();
      if (detectionId && !detectionHandled.current) {
        detectionHandled.current = true;
        // Reuse the session already linked to this detection if one exists.
        const existing = list.find((s) => String(s.detectionId) === String(detectionId));
        if (existing) {
          setActiveId(existing.id);
          loadMessages(existing.id);
        } else {
          try { await createSession(detectionId); }
          catch (err) { setError(errorMessage(err, 'Could not start a conversation about this detection.')); }
        }
      } else if (list.length) {
        setActiveId(list[0].id);
        loadMessages(list[0].id);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  const selectSession = (sessionId) => {
    setActiveId(sessionId);
    setError(null);
    loadMessages(sessionId);
  };

  const send = async (text) => {
    const message = (text ?? input).trim();
    if (!message || sending) return;
    setSending(true); setError(null); setInput('');
    let sessionId = activeId;
    try {
      if (!sessionId) {
        const session = await createSession(detectionId || null);
        sessionId = session.id;
      }
      setMessages((prev) => [...prev, { id: `temp-${Date.now()}`, role: 'user', message }]);
      const res = await client.post(`/chat/sessions/${sessionId}/messages`, { message });
      const payload = dataOf(res) || {};
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => !String(m.id).startsWith('temp-'));
        return [
          ...withoutTemp,
          ...(payload.userMessage ? [payload.userMessage] : [{ id: `u-${Date.now()}`, role: 'user', message }]),
          ...(payload.assistantMessage ? [payload.assistantMessage] : []),
        ];
      });
      if (payload.session) {
        setSessions((prev) => prev.map((s) => (s.id === payload.session.id ? payload.session : s)));
      } else {
        loadSessions();
      }
    } catch (err) {
      setError(errorMessage(err, 'Your message could not be sent. Please try again.'));
      setInput(message);
    } finally { setSending(false); }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await client.delete(`/chat/sessions/${toDelete.id}`);
      const remaining = sessions.filter((s) => s.id !== toDelete.id);
      setSessions(remaining);
      if (activeId === toDelete.id) {
        setActiveId(remaining[0]?.id ?? null);
        if (remaining[0]) loadMessages(remaining[0].id); else setMessages([]);
      }
    } catch (err) {
      setError(errorMessage(err, 'Could not delete that conversation.'));
    } finally { setToDelete(null); }
  };

  const activeSession = sessions.find((s) => s.id === activeId);

  return (
    <div>
      <PageHeader
        title="Crop assistant"
        subtitle="Answers come from the disease database first and are labelled by source. The assistant will say so when it has no verified information."
      />
      {error && <div className="mb-4"><ErrorState message={error} /></div>}

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="card h-fit p-4" aria-label="Conversations">
          <button
            type="button" className="btn-primary w-full"
            onClick={async () => { try { await createSession(null); } catch (err) { setError(errorMessage(err, 'Could not start a new conversation.')); } }}
          >
            <Plus className="h-4 w-4" /> New conversation
          </button>
          <div className="mt-4 space-y-1.5">
            {loadingSessions ? (
              <p className="muted flex items-center gap-2 px-2 py-4 text-sm"><Spinner className="h-4 w-4" /> Loading conversations…</p>
            ) : sessions.length === 0 ? (
              <p className="muted px-2 py-4 text-sm">No conversations yet. Ask a question to get started.</p>
            ) : sessions.map((session) => (
              <div
                key={session.id}
                className={`group flex items-center gap-2 rounded-2xl px-3 py-2.5 transition ${session.id === activeId ? 'bg-forest-50 dark:bg-forest-900/60' : 'hover:bg-forest-50 dark:hover:bg-forest-900/40'}`}
              >
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => selectSession(session.id)}>
                  <span className="block truncate text-sm font-medium">{session.title || 'New conversation'}</span>
                  <span className="muted block text-xs">
                    {fmtDateOnly(session.updatedAt || session.createdAt)}
                    {session.detectionId ? ' · about a detection' : ''}
                  </span>
                </button>
                <button
                  type="button" aria-label="Delete conversation"
                  className="muted shrink-0 rounded-lg p-1.5 opacity-0 transition hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
                  onClick={() => setToDelete(session)}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        <section className="card flex min-h-[34rem] flex-col" aria-label="Chat">
          {activeSession?.detectionId && (
            <p className="flex items-center gap-2 border-b border-token px-5 py-3 text-sm">
              <ScanSearch className="h-4 w-4 text-forest-600 dark:text-leaf-400" />
              This conversation is linked to detection #{activeSession.detectionId}.
            </p>
          )}
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5" style={{ maxHeight: '60vh' }}>
            {loadingMessages ? <LoadingState message="Loading messages…" />
              : messages.length === 0 ? (
                <EmptyState
                  icon={MessageCircle}
                  title="Ask about a crop disease"
                  message="Try one of the suggested questions, or type your own below."
                />
              ) : messages.map((message) => <MessageBubble key={message.id} message={message} />)}
            {sending && <TypingIndicator />}
          </div>

          {messages.length === 0 && !loadingMessages && (
            <div className="flex flex-wrap gap-2 px-5 pb-3">
              {SUGGESTED_QUESTIONS.map((question) => (
                <button
                  key={question} type="button" disabled={sending}
                  onClick={() => send(question)}
                  className="rounded-full border border-token px-3.5 py-1.5 text-sm transition hover:border-forest-300 hover:bg-forest-50 disabled:opacity-50 dark:hover:bg-forest-900/50"
                >
                  {question}
                </button>
              ))}
            </div>
          )}

          <form
            className="flex gap-2 border-t border-token p-4"
            onSubmit={(e) => { e.preventDefault(); send(); }}
          >
            <input
              className="input flex-1" value={input} onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about symptoms, causes or treatments…"
              aria-label="Message" disabled={sending} maxLength={2000}
            />
            <button type="submit" className="btn-primary px-5" disabled={sending || !input.trim()}>
              {sending ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this conversation?"
        message="All messages in it will be permanently removed."
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
