import React, { useEffect, useState, useCallback } from 'react';
import {
  Library,
  FileText,
  Trash2,
  Eye,
  Loader2,
  ChevronDown,
  AlertCircle,
  CheckCircle,
  Clock,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useStore } from '../store/useStore';
import type { Document, Summary } from '../types';

export default function DocumentLibraryPage() {
  const { session } = useStore();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [summaries, setSummaries] = useState<Record<string, Summary>>({});
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);

  const fetchDocuments = useCallback(async () => {
    if (!session?.user) return;
    setLoading(true);
    const { data } = await supabase
      .from('documents')
      .select('*')
      .eq('user_id', session.user.id)
      .order('upload_time', { ascending: false });
    setDocuments((data ?? []) as Document[]);
    setLoading(false);
  }, [session]);

  const fetchSummary = async (docId: string) => {
    if (summaries[docId]) return;
    const { data } = await supabase
      .from('summaries')
      .select('*')
      .eq('doc_id', docId)
      .single();
    if (data) setSummaries((prev) => ({ ...prev, [docId]: data as Summary }));
  };

  useEffect(() => { fetchDocuments(); }, [fetchDocuments]);

  const handleDelete = async (doc: Document) => {
    if (!confirm(`Delete "${doc.file_name}"? This cannot be undone.`)) return;
    await supabase.storage.from('documents').remove([doc.file_url]);
    await supabase.from('documents').delete().eq('doc_id', doc.doc_id);
    setDocuments((prev) => prev.filter((d) => d.doc_id !== doc.doc_id));
    if (selectedDoc?.doc_id === doc.doc_id) setSelectedDoc(null);
  };

  const handleView = async (doc: Document) => {
    setSelectedDoc(doc);
    fetchSummary(doc.doc_id);
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case 'done': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'processing': return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      case 'error': return <AlertCircle className="w-4 h-4 text-red-500" />;
      default: return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const statusBg: Record<string, string> = {
    done: 'bg-green-50 text-green-700 border-green-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200',
    error: 'bg-red-50 text-red-700 border-red-200',
    pending: 'bg-gray-50 text-gray-600 border-gray-200',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Document Library</h1>
        <p className="mt-1 text-gray-500">Browse, inspect, and manage all your uploaded research documents.</p>
      </div>

      <div className="flex gap-6">
        {/* Document List */}
        <div className="flex-1 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-bold text-gray-900 flex items-center gap-2">
              <Library className="w-5 h-5 text-blue-500" />
              All Documents ({documents.length})
            </h2>
          </div>

          {loading ? (
            <div className="flex justify-center items-center h-48">
              <Loader2 className="w-7 h-7 text-blue-500 animate-spin" />
            </div>
          ) : documents.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No documents uploaded yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {documents.map((doc) => (
                <li
                  key={doc.doc_id}
                  className={`flex items-center gap-4 px-5 py-4 hover:bg-gray-50 cursor-pointer transition-colors ${selectedDoc?.doc_id === doc.doc_id ? 'bg-blue-50/50' : ''}`}
                  onClick={() => handleView(doc)}
                >
                  <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{doc.file_name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-gray-400">{doc.domain}</span>
                      <span className="text-gray-300">•</span>
                      <span className="text-xs text-gray-400">
                        {new Date(doc.upload_time).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 border rounded-full font-medium flex items-center gap-1 ${statusBg[doc.processing_status] ?? statusBg.pending}`}>
                      {statusIcon(doc.processing_status)}
                      {doc.processing_status}
                    </span>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(doc); }}
                      className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Summary Panel */}
        {selectedDoc && (
          <div className="w-96 flex-shrink-0 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
                <Eye className="w-4 h-4 text-blue-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-gray-900 truncate">{selectedDoc.file_name}</p>
                <p className="text-xs text-gray-400">{selectedDoc.domain}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {summaries[selectedDoc.doc_id] ? (
                <>
                  <section>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Executive Summary</h3>
                    <p className="text-sm text-gray-700 leading-relaxed">{summaries[selectedDoc.doc_id].executive_summary}</p>
                  </section>

                  <section>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Key Takeaways</h3>
                    <ul className="space-y-1">
                      {summaries[selectedDoc.doc_id].key_takeaways?.map((t, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                          {t}
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Risks</h3>
                    <ul className="space-y-1">
                      {summaries[selectedDoc.doc_id].risks?.map((r, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 flex-shrink-0" />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Trend Signals</h3>
                    <div className="flex flex-wrap gap-2">
                      {summaries[selectedDoc.doc_id].trend_signals?.map((t, i) => (
                        <span key={i} className="text-xs px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
                          {t}
                        </span>
                      ))}
                    </div>
                  </section>
                </>
              ) : selectedDoc.processing_status !== 'done' ? (
                <div className="flex flex-col items-center justify-center h-32 text-gray-400">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-400 mb-2" />
                  <p className="text-sm">Document still processing…</p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-32 text-gray-400">
                  <AlertCircle className="w-6 h-6 mb-2 opacity-50" />
                  <p className="text-sm">No summary available.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
