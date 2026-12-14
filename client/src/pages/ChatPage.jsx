import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import toast from 'react-hot-toast';
import { Bot, Plus, Send, Trash2, User as UserIcon } from 'lucide-react';
import api from '../api/client';
import MedicalDisclaimer from '../components/MedicalDisclaimer';

const markdownComponents = {
  h1: ({ children }) => <h1 className="text-lg font-bold mt-4 mb-2 first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="text-base font-bold mt-4 mb-2 first:mt-0">{children}</h2>,
  h3: ({ children }) => (
    <h3 className="text-sm font-bold text-teal-700 dark:text-teal-300 mt-4 mb-1.5 first:mt-0">
      {children}
    </h3>
  ),
  p: ({ children }) => <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-5 mb-3 space-y-1.5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 mb-3 space-y-1.5">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-slate-900 dark:text-white">{children}</strong>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-teal-500 pl-3 italic text-slate-600 dark:text-slate-300 my-3">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
      <table className="w-full text-left text-xs sm:text-sm border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-slate-100 dark:bg-slate-800/80">{children}</thead>,
  th: ({ children }) => (
    <th className="border-b border-slate-200 dark:border-slate-700 px-3 py-2 font-semibold">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border-b border-slate-100 dark:border-slate-800 px-3 py-2 align-top">{children}</td>
  ),
  code: ({ inline, children }) =>
    inline ? (
      <code className="rounded bg-slate-200/70 dark:bg-slate-700 px-1.5 py-0.5 text-xs font-mono">
        {children}
      </code>
    ) : (
      <pre className="my-3 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
        <code>{children}</code>
      </pre>
    ),
};

export default function ChatPage() {
  const location = useLocation();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [attachedContext, setAttachedContext] = useState(location.state?.attachedContext || null);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef(null);

  const loadConversations = async () => {
    const res = await api.get('/chat');
    setConversations(res.data.conversations || []);
    return res.data.conversations || [];
  };

  useEffect(() => {
    loadConversations().then((list) => {
      if (location.state?.attachedContext) {
        createNewChat(location.state.attachedContext);
      } else if (list[0]) {
        selectChat(list[0]._id);
      }
    });
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const createNewChat = async (ctx = null) => {
    const res = await api.post('/chat', {
      title: ctx ? `Research: ${ctx.label}` : 'New Research Chat',
      attachedContext: ctx,
    });
    const conv = res.data.conversation;
    setConversations((prev) => [conv, ...prev]);
    setActiveId(conv._id);
    setMessages([]);
    setAttachedContext(conv.attachedContext || null);
  };

  const selectChat = async (id) => {
    setActiveId(id);
    const res = await api.get(`/chat/${id}/messages`);
    setMessages(res.data.messages || []);
    setAttachedContext(res.data.conversation?.attachedContext || null);
  };

  const deleteChat = async (id) => {
    await api.delete(`/chat/${id}`);
    setConversations((prev) => prev.filter((c) => c._id !== id));
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim() || streaming) return;

    let targetId = activeId;
    if (!targetId) {
      const res = await api.post('/chat', {
        title: input.slice(0, 40),
        attachedContext,
      });
      targetId = res.data.conversation._id;
      setConversations((prev) => [res.data.conversation, ...prev]);
      setActiveId(targetId);
    }

    const userText = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: userText }, { role: 'assistant', content: '' }]);
    setStreaming(true);

    try {
      const base = import.meta.env.VITE_API_BASE_URL || '/api';
      const response = await fetch(`${base}/chat/${targetId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ content: userText }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.message || `HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split('\n')) {
          if (line.startsWith('data: ')) {
            const payload = JSON.parse(line.slice(6));
            if (payload.type === 'delta') {
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = {
                  ...copy[copy.length - 1],
                  content: copy[copy.length - 1].content + payload.text,
                };
                return copy;
              });
            } else if (payload.type === 'error') {
              toast.error(payload.message || 'AI stream error');
            }
          }
        }
      }
    } catch (err) {
      toast.error(err.message || 'Failed to stream AI response');
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-11rem)] gap-4">
      {/* Chat List */}
      <div className="hidden md:flex w-64 flex-col rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <button
          onClick={() => createNewChat(null)}
          className="mb-3 flex items-center justify-center gap-2 rounded-lg bg-teal-600 py-2 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" /> New Chat
        </button>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {conversations.map((c) => (
            <div
              key={c._id}
              onClick={() => selectChat(c._id)}
              className={`group flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs ${
                activeId === c._id
                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="truncate">{c.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteChat(c._id);
                }}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex flex-1 flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        <div className="border-b border-slate-200 p-3 dark:border-slate-800 space-y-2">
          <MedicalDisclaimer compact />
          {attachedContext?.type && (
            <div className="text-xs text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 px-3 py-1.5 rounded-lg">
              Attached {attachedContext.type}: <strong>{attachedContext.label}</strong>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
          {messages.length === 0 && (
            <div className="text-center text-sm text-slate-400 mt-16 space-y-1">
              <Bot className="h-8 w-8 mx-auto text-teal-600/70 mb-2" />
              <p className="font-medium text-slate-600 dark:text-slate-300">
                MedResearch AI Assistant
              </p>
              <p>Ask any pharmacology, drug mechanism, or medical research question.</p>
            </div>
          )}

          {messages.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="flex justify-end items-start gap-2.5 max-w-4xl mx-auto">
                <div className="max-w-[78%] rounded-2xl rounded-tr-sm bg-teal-600 px-4 py-2.5 text-sm text-white shadow-sm">
                  {m.content}
                </div>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900 dark:text-teal-300">
                  <UserIcon className="h-4 w-4" />
                </div>
              </div>
            ) : (
              <div key={i} className="flex justify-start items-start gap-3 max-w-4xl mx-auto">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-teal-600 dark:bg-slate-800 dark:text-teal-400 mt-0.5">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm bg-slate-50 border border-slate-100 px-5 py-4 text-sm text-slate-800 dark:bg-slate-800/60 dark:border-slate-800 dark:text-slate-100">
                  {m.content ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                      {m.content}
                    </ReactMarkdown>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-400 animate-pulse">
                      Thinking...
                    </span>
                  )}
                </div>
              </div>
            )
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={sendMessage} className="border-t border-slate-200 p-3 flex gap-2 dark:border-slate-800">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI Research Assistant..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            disabled={streaming}
            className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
