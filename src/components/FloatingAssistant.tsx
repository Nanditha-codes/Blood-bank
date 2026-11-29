import React, { useState } from 'react';
import { MessageSquareHeart, Send, X, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

export function FloatingAssistant() {
  const { language, t } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text:
        language === 'hi'
          ? 'नमस्ते! रक्तदान पात्रता, तैयारी या रक्त समूह मिलान से जुड़े प्रश्न पूछें।'
          : 'Hello! Ask me anything about blood donation eligibility, preparation, recovery, or blood compatibility.',
    },
  ]);

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;
    const nextHistory = [...messages, { role: 'user' as const, text: query }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          language,
          history: nextHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assistant unavailable.');
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err.message || 'Unable to reach assistant right now.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-40">
      {open ? (
        <div className="w-[calc(100vw-2rem)] sm:w-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
          <div className="bg-[#D32F2F] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="w-5 h-5" />
              <span className="font-display font-bold text-sm">{t('chatTitle')}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/15"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2 border-b border-amber-200 dark:border-amber-800/60 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{t('chatDisclaimer')}</span>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[220px]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#D32F2F] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-[#222222] dark:text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-500 dark:text-slate-400">Thinking...</div>
            )}
          </div>

          <div className="px-3 pb-2 flex gap-1.5 overflow-x-auto">
            {[
              'Can I donate after a tattoo?',
              'What to eat before donating?',
              'Who can receive O- blood?',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="text-[11px] whitespace-nowrap px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-[#FDECEA] hover:text-[#9A0007] transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('chatPlaceholder')}
              className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#D32F2F]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#D32F2F] text-white inline-flex items-center justify-center hover:bg-[#9A0007] disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-[48px] px-4 rounded-full bg-[#D32F2F] hover:bg-[#9A0007] text-white shadow-lg flex items-center gap-2 text-sm font-semibold transition-transform active:scale-95"
          aria-label="Open donation assistant"
        >
          <MessageSquareHeart className="w-5 h-5" />
          <span className="hidden sm:inline">Ask Assistant</span>
        </button>
      )}
    </div>
  );
}
