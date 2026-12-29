import React, { useEffect, useState } from 'react';
import { ApiService, type OfferMessage } from '../lib/api';
import StatusBanner from './StatusBanner';

interface OfferMessagesPanelProps {
  offerId: string;
}

export default function OfferMessagesPanel({ offerId }: OfferMessagesPanelProps) {
  const [messages, setMessages] = useState<OfferMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setErrorMsg('');
      try {
        const list = await ApiService.getOfferMessages(offerId);
        if (!cancelled) setMessages(list);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Could not load messages.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [offerId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSending(true);
    setErrorMsg('');
    try {
      const created = await ApiService.sendOfferMessage(offerId, trimmed);
      setMessages((prev) => [...prev, created]);
      setDraft('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="bg-surface-card border border-outline-variant rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-outline-variant pb-3">
        <h2 className="font-mono text-xs uppercase tracking-wider text-ink-muted flex items-center gap-2">
          <span className="material-symbols-outlined text-[16px] text-primary-ink">forum</span>
          <span>Secure Offer Messages</span>
        </h2>
        <span className="text-[11px] text-ink-subtle">Phone numbers stay private until accepted</span>
      </div>

      <StatusBanner variant="error" message={errorMsg} />

      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
        {loading ? (
          <p className="text-xs text-ink-muted py-4 text-center">Loading conversation...</p>
        ) : messages.length === 0 ? (
          <p className="text-xs text-ink-muted py-4 text-center">
            No messages yet. Clarify shift hours, instrumentation, or case mix here.
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`p-3 rounded-xl text-xs max-w-[85%] ${
                msg.isSelf
                  ? 'ml-auto bg-primary text-on-primary'
                  : 'bg-surface-subtle border border-outline-variant text-ink'
              }`}
            >
              <div className="flex items-center justify-between gap-3 mb-1 opacity-80 font-mono text-[10px]">
                <span className="font-semibold">{msg.isSelf ? 'You' : msg.senderName}</span>
                <span>
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.body}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1500}
          placeholder="Write a message..."
          className="flex-1 px-3.5 min-h-[44px] bg-surface-subtle border border-outline rounded-xl text-xs text-ink placeholder:text-ink-subtle outline-none focus:bg-surface-card focus:border-primary"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="px-4 min-h-[44px] bg-primary hover:bg-primary-hover text-on-primary rounded-xl text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[16px]">send</span>
          <span>Send</span>
        </button>
      </form>
    </section>
  );
}
