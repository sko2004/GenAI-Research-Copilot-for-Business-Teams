import React, { useState } from 'react';
import { TrendingUp, Loader2, Sparkles, Tag, Download, Copy, CheckCheck } from 'lucide-react';
import { generateTrends } from '../lib/api';
import { useStore } from '../store/useStore';
import { supabase } from '../lib/supabase';

const DOMAINS = [
  'All Domains', 'EV / Automotive', 'Healthcare', 'Finance & Banking',
  'ESG / Sustainability', 'Technology', 'Policy & Regulation',
  'Retail & Consumer', 'Energy', 'Real Estate',
];

const TREND_CATEGORIES = [
  'Macroeconomic Shifts', 'Regulatory Developments', 'Technology Adoption',
  'Demand-Side Changes', 'Competitive Dynamics', 'Cost & Supply Chain Pressures',
  'Emerging Business Models', 'ESG & Sustainability',
];

interface TrendResult { domain: string; trend_summary: string; createdAt: Date; }

export default function TrendsPage() {
  const { session } = useStore();
  const [selectedDomain, setSelectedDomain] = useState('All Domains');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrendResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!session?.user) return;
    setLoading(true);
    try {
      const res = await generateTrends({ user_id: session.user.id, domain: selectedDomain });
      const newResult = { domain: res.domain, trend_summary: res.trend_summary, createdAt: new Date() };
      setResult(newResult);
      await supabase.from('trend_reports').insert({ user_id: session.user.id, domain: selectedDomain, trend_summary: res.trend_summary });
    } catch (err: any) {
      alert('Trend analysis failed: ' + (err.message ?? 'Unknown error'));
    } finally { setLoading(false); }
  };

  const handleCopy = () => { if (result) { navigator.clipboard.writeText(result.trend_summary); setCopied(true); setTimeout(() => setCopied(false), 2000); } };
  const handleDownload = () => {
    if (!result) return;
    const blob = new Blob([`# Trend Analysis: ${result.domain}\n\n${result.trend_summary}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `trend_analysis_${result.domain.replace(/\s+/g, '_')}.md`; a.click();
    URL.revokeObjectURL(url);
  };

  const renderMarkdown = (text: string) =>
    text.split('\n').map((line, i) => {
      if (line.startsWith('# ')) return <h1 key={i} className="text-xl font-bold text-gray-900 mt-5 mb-2">{line.slice(2)}</h1>;
      if (line.startsWith('## ')) return <h2 key={i} className="text-lg font-bold text-gray-800 mt-5 mb-2">{line.slice(3)}</h2>;
      if (line.startsWith('### ')) return <h3 key={i} className="text-base font-bold text-gray-700 mt-3 mb-1">{line.slice(4)}</h3>;
      if (line.match(/^\d+\.\s\*\*/)) return <h2 key={i} className="text-base font-bold text-gray-800 mt-5 mb-2">{line.replace(/\*\*/g, '').replace(/^\d+\.\s/, '')}</h2>;
      if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="text-sm text-gray-700 ml-5 mb-1 list-disc">{line.slice(2).replace(/\*\*/g, '')}</li>;
      if (line.trim() === '') return <br key={i} />;
      return <p key={i} className="text-sm text-gray-700 leading-relaxed mb-1">{line.replace(/\*\*/g, '')}</p>;
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Trend Analysis</h1>
        <p className="mt-1 text-gray-500">Extract macro trends from your documents. Runs via FastAPI + Groq.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 space-y-5">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <h2 className="font-bold text-gray-900">Configuration</h2>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1 flex items-center gap-1"><Tag className="w-4 h-4 text-gray-400" />Domain Focus</label>
              <select value={selectedDomain} onChange={(e) => setSelectedDomain(e.target.value)}
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-400">
                {DOMAINS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <button onClick={handleGenerate} disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-5 py-3 rounded-xl text-sm font-medium transition-colors shadow-sm">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading ? 'Analysing…' : 'Extract Trends'}
            </button>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-bold text-gray-700 mb-3">Trend Categories</h3>
            <ul className="space-y-2">
              {TREND_CATEGORIES.map((cat) => (
                <li key={cat} className="flex items-center gap-2 text-xs text-gray-600">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />{cat}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="lg:col-span-3">
          {loading ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm h-96 flex flex-col items-center justify-center gap-4 text-gray-400">
              <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
              <p className="text-sm font-medium">Python backend extracting trends from documents…</p>
            </div>
          ) : result ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <p className="font-bold text-gray-900">Trend Report – {result.domain}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{result.createdAt.toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={handleCopy} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 border border-gray-200 rounded-xl px-3 py-1.5 hover:bg-gray-50 transition-colors">
                    {copied ? <CheckCheck className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button onClick={handleDownload} className="flex items-center gap-1.5 text-sm text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl px-3 py-1.5 transition-colors">
                    <Download className="w-4 h-4" /> Export
                  </button>
                </div>
              </div>
              <div className="p-6 overflow-y-auto max-h-[65vh]">{renderMarkdown(result.trend_summary)}</div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm h-96 flex flex-col items-center justify-center gap-4 text-gray-300">
              <TrendingUp className="w-16 h-16 opacity-30" />
              <div className="text-center">
                <p className="text-base font-semibold text-gray-400">No analysis yet</p>
                <p className="text-sm text-gray-400 mt-1">Select a domain and click Extract Trends</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
