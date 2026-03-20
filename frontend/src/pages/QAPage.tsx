import React, { useState, useRef, useEffect } from 'react';
import {
  Send, Sparkles, FileText, Loader2, Copy, CheckCheck,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { askQuestion, type QAResponse } from '../lib/api';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  result?: QAResponse;
  timestamp: Date;
}

type QueryType = 'open_qa' | 'risk_query' | 'comparison_query' | 'trend_query' | 'summary_query';

const QUERY_TYPES: { value: QueryType; label: string }[] = [
  { value: 'open_qa', label: 'General Q&A' },
  { value: 'risk_query', label: 'Risk Analysis' },
  { value: 'comparison_query', label: 'Comparison' },
  { value: 'trend_query', label: 'Trend Extraction' },
  { value: 'summary_query', label: 'Summarization' },
];

const SUGGESTED_QUERIES = [
  { text: 'What are the major growth drivers in this market?', type: 'open_qa' as QueryType },
  { text: 'Identify all risks mentioned across the documents.', type: 'risk_query' as QueryType },
  { text: 'What emerging trends are appearing in the reports?', type: 'trend_query' as QueryType },
  { text: 'Compare the strategic positions of the companies.', type: 'comparison_query' as QueryType },
];

export default function QAPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState('');
  const [queryType, setQueryType] = useState<QueryType>('open_qa');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { session } = useStore();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = async (overrideQuery?: string, overrideType?: QueryType) => {
    const q = (overrideQuery ?? query).trim();
    const qType = overrideType ?? queryType;
    if (!q || !session?.user) return;

    setMessages((prev) => [...prev, {
      id: crypto.randomUUID(), role: 'user', content: q, timestamp: new Date(),
    }]);
    setQuery('');
    setLoading(true);

    try {
      // All RAG logic runs in Python backend
      const result = await askQuestion({
        user_id: session.user.id,
        query: q,
        query_type: qType,
      });

      setMessages((prev) => [...prev, {
        id: crypto.randomUUID(), role: 'assistant', content: result.answer, result, timestamp: new Date(),
      }]);
    } catch (err: any) {
      setMessages((prev) => [...prev, {
        id: crypto.randomUUID(), role: 'assistant',
        content: `⚠️ Backend error: ${err.message ?? 'Could not reach the Python API. Make sure the backend is running on port 8000.'}`,
        timestamp: new Date(),
      }]);
    } finally {
      setLoading(false);
    }
  };

  const copyMessage = (id: string, content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const confidenceColor = (score: number) => {
    if (score >= 0.8) return 'text-green-600 bg-green-50';
    if (score >= 0.6) return 'text-amber-600 bg-amber-50';
    return 'text-red-600 bg-red-50';
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex-none mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Research Q&amp;A Copilot</h1>
        <p className="mt-1 text-gray-500">
          Ask complex business questions. Retrieval and synthesis run in the Python backend.
        </p>
      </div>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col gap-6 min-h-0">
        {messages.length === 0 && !loading && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
            <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-4">
              <Sparkles className="w-8 h-8 text-blue-500" />
            </div>
            <h3 className="text-lg font-bold text-gray-800">Start your research</h3>
            <p className="text-gray-500 mt-2 max-w-sm text-sm">
              Questions are sent to the FastAPI backend which retrieves relevant chunks from Supabase
              and synthesizes answers via Groq.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl w-full">
              {SUGGESTED_QUERIES.map((s, i) => (
                <button
                  key={i}
                  onClick={() => handleSubmit(s.text, s.type)}
                  className="text-left p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-800 transition-all"
                >
                  <span className="text-xs font-semibold text-gray-400 block mb-1 uppercase tracking-wider">
                    {QUERY_TYPES.find((t) => t.value === s.type)?.label}
                  </span>
                  {s.text}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ${msg.role === 'user' ? 'bg-gradient-to-br from-violet-500 to-indigo-600' : 'bg-gradient-to-br from-blue-500 to-blue-700'}`}>
              {msg.role === 'user' ? (
                <span className="text-white text-xs font-bold">U</span>
              ) : (
                <Sparkles className="w-4 h-4 text-white" />
              )}
            </div>

            <div className={`flex-1 max-w-3xl ${msg.role === 'user' ? 'flex flex-col items-end' : ''}`}>
              {msg.role === 'user' ? (
                <div className="bg-violet-600 text-white px-4 py-3 rounded-2xl rounded-tr-md text-sm inline-block max-w-lg">
                  {msg.content}
                </div>
              ) : (
                <div className="bg-gray-50 border border-gray-100 rounded-2xl rounded-tl-md px-5 py-4 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      {msg.content.split('\n').map((line, i) =>
                        line.trim() ? (
                          <p key={i} className="text-sm text-gray-800 leading-relaxed mb-1">{line}</p>
                        ) : <br key={i} />
                      )}
                    </div>
                    <button
                      onClick={() => copyMessage(msg.id, msg.content)}
                      className="flex-shrink-0 p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                    >
                      {copiedId === msg.id ? <CheckCheck className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>

                  {msg.result && msg.result.sources.length > 0 && (
                    <div className="border-t border-gray-200 pt-3 mt-3">
                      <div className="flex items-center gap-2 mb-2">
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                          Sources ({msg.result.sources.length})
                        </p>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${confidenceColor(msg.result.confidence)}`}>
                          {Math.round(msg.result.confidence * 100)}% confidence
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {msg.result.sources.slice(0, 4).map((src, j) => (
                          <div key={j} className="bg-white border border-gray-200 rounded-xl p-3 text-xs">
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="font-semibold text-gray-700 truncate flex items-center gap-1">
                                <FileText className="w-3 h-3 text-blue-500 flex-shrink-0" />
                                {src.file_name}
                              </span>
                              {src.page_no != null && (
                                <span className="text-gray-400 flex-shrink-0">p.{src.page_no}</span>
                              )}
                            </div>
                            <p className="text-gray-500 italic line-clamp-2">"…{src.chunk_text?.slice(0, 120)}…"</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <p className="text-xs text-gray-400 mt-1 px-1">
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-4">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0 shadow-sm">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="bg-gray-50 border border-gray-100 rounded-2xl rounded-tl-md px-5 py-4 flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
              <span className="text-sm text-gray-500">Backend retrieving and synthesizing…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div className="flex-none mt-4 bg-white rounded-2xl border border-gray-200 shadow-sm focus-within:ring-2 focus-within:ring-blue-400 focus-within:border-transparent transition-all">
        <div className="flex items-end gap-3 p-3">
          <div className="flex-shrink-0">
            <select
              value={queryType}
              onChange={(e) => setQueryType(e.target.value as QueryType)}
              className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 focus:outline-none text-gray-600 font-medium cursor-pointer"
            >
              {QUERY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <textarea
            className="flex-1 text-sm resize-none outline-none bg-transparent placeholder-gray-400 text-gray-900 max-h-32 min-h-[2.5rem] py-2"
            placeholder="Ask a business research question…"
            rows={1}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); } }}
          />
          <button
            onClick={() => handleSubmit()}
            disabled={loading || !query.trim()}
            className="flex-shrink-0 w-10 h-10 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition-colors shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-2 px-4 pb-3 overflow-x-auto">
          <span className="text-xs font-semibold text-gray-400 flex-shrink-0">TRY:</span>
          {SUGGESTED_QUERIES.slice(0, 3).map((s, i) => (
            <button
              key={i}
              onClick={() => setQuery(s.text)}
              className="text-xs bg-gray-50 text-gray-600 px-3 py-1 rounded-full border border-gray-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-colors flex-shrink-0 whitespace-nowrap"
            >
              {s.text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
