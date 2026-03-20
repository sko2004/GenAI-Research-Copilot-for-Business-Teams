import React, { useState } from 'react';
import { GitCompare, Loader2, Plus, X, Copy, CheckCheck, Download } from 'lucide-react';
import { generateComparison, type ComparisonResponse } from '../lib/api';
import { useStore } from '../store/useStore';
import { supabase } from '../lib/supabase';

const COMPARISON_DIMENSIONS = [
  'Market Position', 'Growth Strategy', 'Product / Service Focus',
  'Strengths', 'Weaknesses & Risks', 'Revenue Model', 'Expansion Priorities',
  'Technology Adoption', 'Regulatory Exposure', 'Strategic Posture',
];

export default function ComparisonPage() {
  const { session } = useStore();
  const [entities, setEntities] = useState<string[]>(['', '']);
  const [extraContext, setExtraContext] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ComparisonResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const addEntity = () => setEntities((prev) => [...prev, '']);
  const removeEntity = (i: number) => setEntities((prev) => prev.filter((_, j) => j !== i));
  const updateEntity = (i: number, val: string) =>
    setEntities((prev) => prev.map((e, j) => (j === i ? val : e)));

  const handleCompare = async () => {
    const filled = entities.filter(Boolean);
    if (filled.length < 2 || !session?.user) return;
    setLoading(true);
    try {
      const res = await generateComparison({
        user_id: session.user.id,
        entities: filled,
        extra_context: extraContext || undefined,
      });
      setResult(res);
      await supabase.from('comparison_reports').insert({
        user_id: session.user.id,
        title: res.title,
        compared_entities: res.entities,
        generated_output: res.output,
      });
    } catch (err: any) {
      alert('Comparison failed: ' + (err.message ?? 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (result) { navigator.clipboard.writeText(result.output); setCopied(true); setTimeout(() => setCopied(false), 2000); }
  };

  const handleDownload = () => {
    if (!result) return;
    const blob = new Blob([`# ${result.title}\n\n${result.output}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${result.title.replace(/\s+/g, '_')}_comparison.md`; a.click();
    URL.revokeObjectURL(url);
  };

  const renderLines = (text: string) =>
    text.split('\n').map((line, i) => {
      if (line.startsWith('# ')) return <h1 key={i} className="text-xl font-bold text-gray-900 mt-4 mb-2">{line.slice(2)}</h1>;
      if (line.startsWith('## ')) return <h2 key={i} className="text-lg font-bold text-gray-800 mt-4 mb-2">{line.slice(3)}</h2>;
      if (line.startsWith('### ')) return <h3 key={i} className="text-base font-bold text-gray-700 mt-3 mb-1">{line.slice(4)}</h3>;
      if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="text-sm text-gray-700 ml-4 mb-1 list-disc">{line.slice(2).replace(/\*\*/g, '')}</li>;
      if (line.startsWith('|')) return <p key={i} className="font-mono text-xs text-gray-700 whitespace-pre">{line}</p>;
      if (line.trim() === '') return <br key={i} />;
      return <p key={i} className="text-sm text-gray-700 leading-relaxed mb-1">{line.replace(/\*\*/g, '')}</p>;
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Competitor Comparison</h1>
        <p className="mt-1 text-gray-500">Generate McKinsey-style competitive analysis. Runs in the Python backend with Groq.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-5">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <h2 className="font-bold text-gray-900">Entities to Compare</h2>
            <div className="space-y-3">
              {entities.map((entity, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="text" value={entity} onChange={(e) => updateEntity(i, e.target.value)}
                    placeholder={`Entity ${i + 1}`}
                    className="flex-1 text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 bg-gray-50"
                  />
                  {entities.length > 2 && (
                    <button onClick={() => removeEntity(i)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {entities.length < 5 && (
                <button onClick={addEntity} className="w-full flex items-center gap-2 justify-center text-sm text-blue-600 border border-dashed border-blue-300 rounded-xl py-2 hover:bg-blue-50 transition-colors">
                  <Plus className="w-4 h-4" /> Add Entity
                </button>
              )}
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Additional Context (optional)</label>
              <textarea rows={3} value={extraContext} onChange={(e) => setExtraContext(e.target.value)}
                placeholder="e.g. Focus on India expansion strategy, Q4 2024…"
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-blue-400 bg-gray-50"
              />
            </div>
            <button onClick={handleCompare} disabled={loading || entities.filter(Boolean).length < 2}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-3 rounded-xl text-sm font-medium transition-colors shadow-sm"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
              {loading ? 'Generating…' : 'Generate Comparison'}
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-bold text-gray-700 mb-3">Comparison Dimensions</h3>
            <div className="flex flex-wrap gap-2">
              {COMPARISON_DIMENSIONS.map((d) => (
                <span key={d} className="text-xs px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full">{d}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          {loading ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm h-96 flex flex-col items-center justify-center gap-4 text-gray-400">
              <Loader2 className="w-10 h-10 text-blue-400 animate-spin" />
              <p className="text-sm font-medium">Python backend constructing comparison…</p>
            </div>
          ) : result ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <p className="font-bold text-gray-900">{result.title}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={handleCopy} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 border border-gray-200 rounded-xl px-3 py-1.5 hover:bg-gray-50 transition-colors">
                    {copied ? <CheckCheck className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button onClick={handleDownload} className="flex items-center gap-1.5 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-xl px-3 py-1.5 transition-colors">
                    <Download className="w-4 h-4" /> Export .md
                  </button>
                </div>
              </div>
              <div className="p-6 overflow-y-auto max-h-[60vh]">
                {renderLines(result.output)}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm h-96 flex flex-col items-center justify-center gap-4 text-gray-300">
              <GitCompare className="w-16 h-16 opacity-30" />
              <div className="text-center">
                <p className="text-base font-semibold text-gray-400">No comparison yet</p>
                <p className="text-sm text-gray-400 mt-1">Enter entities and click Generate</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
