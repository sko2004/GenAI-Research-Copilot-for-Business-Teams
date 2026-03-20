import React, { useState } from 'react';
import {
  Download, Loader2, FileText, BarChart2, AlertTriangle, Lightbulb, GitCompare, BookOpen, CheckCircle,
} from 'lucide-react';
import { generateReport } from '../lib/api';
import { useStore } from '../store/useStore';
import { supabase } from '../lib/supabase';

type ReportType = 'market_outlook' | 'risk_assessment' | 'competitor_landscape' | 'research_memo';

interface ReportTemplate {
  type: ReportType;
  label: string;
  description: string;
  icon: React.ElementType;
  color: string;
}

const REPORT_TEMPLATES: ReportTemplate[] = [
  { type: 'market_outlook', label: 'Market Outlook', description: 'Industry trends, growth drivers, headwinds, and recommendations.', icon: BarChart2, color: 'from-blue-500 to-indigo-600' },
  { type: 'risk_assessment', label: 'Risk Assessment', description: 'Comprehensive risk identification, categorisation, and mitigation.', icon: AlertTriangle, color: 'from-amber-500 to-orange-600' },
  { type: 'competitor_landscape', label: 'Competitor Landscape', description: 'Market player overview, positioning, strengths and weaknesses.', icon: GitCompare, color: 'from-violet-500 to-purple-600' },
  { type: 'research_memo', label: 'Research Memo', description: 'Concise, action-oriented memo with findings and next steps.', icon: BookOpen, color: 'from-emerald-500 to-green-600' },
];

interface GeneratedReport { type: ReportType; title: string; content: string; createdAt: Date; }

export default function ReportExportPage() {
  const { session } = useStore();
  const [selectedType, setSelectedType] = useState<ReportType>('market_outlook');
  const [customTitle, setCustomTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<GeneratedReport | null>(null);

  const selectedTemplate = REPORT_TEMPLATES.find((t) => t.type === selectedType)!;

  const handleGenerate = async () => {
    if (!session?.user) return;
    setLoading(true);
    try {
      const res = await generateReport({
        user_id: session.user.id,
        report_type: selectedType,
        title: customTitle || undefined,
      });
      const newReport: GeneratedReport = { type: selectedType, title: res.title, content: res.content, createdAt: new Date() };
      setReport(newReport);
      await supabase.from('exported_reports').insert({ user_id: session.user.id, report_type: selectedType, report_title: res.title, report_url: '' });
    } catch (err: any) {
      alert('Report generation failed: ' + (err.message ?? 'Unknown error'));
    } finally { setLoading(false); }
  };

  const downloadMarkdown = () => {
    if (!report) return;
    const blob = new Blob([`# ${report.title}\nGenerated: ${report.createdAt.toLocaleString()}\n\n${report.content}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${report.title.replace(/\s+/g, '_')}.md`; a.click();
    URL.revokeObjectURL(url);
  };

  const downloadTxt = () => {
    if (!report) return;
    const blob = new Blob([report.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${report.title.replace(/\s+/g, '_')}.txt`; a.click();
    URL.revokeObjectURL(url);
  };

  const renderMarkdown = (text: string) =>
    text.split('\n').map((line, i) => {
      if (line.startsWith('# ')) return <h1 key={i} className="text-2xl font-bold text-gray-900 mt-6 mb-2">{line.slice(2)}</h1>;
      if (line.startsWith('## ')) return <h2 key={i} className="text-lg font-bold text-gray-800 mt-5 mb-2 border-b border-gray-100 pb-1">{line.slice(3)}</h2>;
      if (line.startsWith('### ')) return <h3 key={i} className="text-base font-bold text-gray-700 mt-4 mb-1">{line.slice(4)}</h3>;
      if (line.match(/^\d+\.\s/)) return <li key={i} className="text-sm text-gray-700 ml-5 mb-1 list-decimal">{line.replace(/^\d+\.\s/, '').replace(/\*\*/g, '')}</li>;
      if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="text-sm text-gray-700 ml-5 mb-1 list-disc">{line.slice(2).replace(/\*\*/g, '')}</li>;
      if (line.startsWith('|')) return <p key={i} className="font-mono text-xs text-gray-600 bg-gray-50 px-2 py-0.5 border-b border-gray-100">{line}</p>;
      if (line.trim() === '') return <br key={i} />;
      return <p key={i} className="text-sm text-gray-700 leading-relaxed mb-1">{line.replace(/\*\*/g, '')}</p>;
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Export Reports</h1>
        <p className="mt-1 text-gray-500">Generate consulting-quality structured reports. Synthesized by the Python backend using Groq.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {REPORT_TEMPLATES.map((template) => {
          const Icon = template.icon;
          const isSelected = selectedType === template.type;
          return (
            <button key={template.type} onClick={() => setSelectedType(template.type)}
              className={`text-left p-4 rounded-2xl border-2 transition-all ${isSelected ? 'border-blue-500 bg-blue-50 shadow-sm' : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'}`}>
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${template.color} flex items-center justify-center mb-3 shadow-sm`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
              <p className="font-bold text-sm text-gray-900">{template.label}</p>
              <p className="text-xs text-gray-500 mt-1 leading-snug">{template.description}</p>
              {isSelected && <div className="mt-2 flex items-center gap-1 text-xs text-blue-600 font-semibold"><CheckCircle className="w-3.5 h-3.5" /> Selected</div>}
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-end gap-4 flex-wrap">
          <div className="flex-1 min-w-48">
            <label className="block text-sm font-semibold text-gray-700 mb-1">Report Title (optional)</label>
            <input type="text" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={`${selectedTemplate.label} – ${new Date().toLocaleDateString()}`}
              className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>
          <button onClick={handleGenerate} disabled={loading}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-6 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-sm">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lightbulb className="w-4 h-4" />}
            {loading ? 'Generating…' : 'Generate Report'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm h-80 flex flex-col items-center justify-center gap-4">
          <Loader2 className="w-10 h-10 text-blue-400 animate-spin" />
          <p className="text-sm text-gray-400 font-medium">FastAPI backend generating {selectedTemplate.label}…</p>
        </div>
      ) : report ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-8 py-5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white">
            <div>
              <p className="font-bold text-gray-900 text-lg">{report.title}</p>
              <p className="text-xs text-gray-400 mt-0.5">Generated: {report.createdAt.toLocaleString()}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={downloadTxt} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 border border-gray-200 rounded-xl px-3 py-1.5 hover:bg-gray-50 transition-colors">
                <Download className="w-4 h-4" /> .txt
              </button>
              <button onClick={downloadMarkdown} className="flex items-center gap-1.5 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-xl px-3 py-1.5 transition-colors">
                <FileText className="w-4 h-4" /> .md
              </button>
            </div>
          </div>
          <div className="px-8 py-6 max-h-[70vh] overflow-y-auto">{renderMarkdown(report.content)}</div>
        </div>
      ) : null}
    </div>
  );
}
