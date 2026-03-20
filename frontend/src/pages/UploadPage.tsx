import React, { useState, useCallback } from 'react';
import {
  UploadCloud,
  FileText,
  Trash2,
  CheckCircle,
  Loader2,
  AlertCircle,
  Tag,
  File,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useStore } from '../store/useStore';
import { processDocument } from '../lib/api';
import { Link } from 'react-router-dom';

type UploadStatus = 'idle' | 'uploading' | 'processing' | 'done' | 'error';

interface FileEntry {
  file: File;
  domain: string;
  status: UploadStatus;
  error?: string;
  chunks?: number;
}

const DOMAINS = [
  'General', 'EV / Automotive', 'Healthcare', 'Finance & Banking',
  'ESG / Sustainability', 'Technology', 'Policy & Regulation',
  'Retail & Consumer', 'Energy', 'Real Estate',
];

const statusLabel: Record<UploadStatus, string> = {
  idle: 'Ready',
  uploading: 'Uploading to storage...',
  processing: 'AI processing...',
  done: 'Complete',
  error: 'Error',
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => {
      const b64 = (reader.result as string).split(',')[1];
      res(b64);
    };
    reader.onerror = rej;
    reader.readAsDataURL(file);
  });
}

export default function UploadPage() {
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [globalDomain, setGlobalDomain] = useState('General');
  const [processing, setProcessing] = useState(false);
  const { session } = useStore();

  const addFiles = useCallback((newFiles: File[]) => {
    const unique = newFiles.filter(
      (f) => !entries.some((e) => e.file.name === f.name && e.file.size === f.size)
    );
    setEntries((prev) => [
      ...prev,
      ...unique.map((file) => ({ file, domain: globalDomain, status: 'idle' as UploadStatus })),
    ]);
  }, [entries, globalDomain]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    addFiles(Array.from(e.dataTransfer.files));
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(Array.from(e.target.files));
  };

  const removeEntry = (index: number) =>
    setEntries((prev) => prev.filter((_, i) => i !== index));

  const updateEntry = (index: number, patch: Partial<FileEntry>) =>
    setEntries((prev) => prev.map((e, i) => (i === index ? { ...e, ...patch } : e)));

  const processAll = async () => {
    if (!session?.user || entries.length === 0) return;
    setProcessing(true);

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (entry.status === 'done') continue;

      try {
        updateEntry(i, { status: 'uploading' });

        // Step 1: Upload raw file to Supabase Storage
        const filePath = `${session.user.id}/${Date.now()}_${entry.file.name}`;
        const { error: storageError } = await supabase.storage
          .from('documents')
          .upload(filePath, entry.file, { upsert: true });
        if (storageError) throw storageError;

        // Step 2: Create DB record
        const { data: docRecord, error: dbError } = await supabase
          .from('documents')
          .insert([{
            user_id: session.user.id,
            file_name: entry.file.name,
            file_url: filePath,
            source_type: entry.file.type || 'unknown',
            domain: entry.domain,
            processing_status: 'processing',
            summary_status: 'pending',
          }])
          .select('doc_id')
          .single();
        if (dbError) throw dbError;

        updateEntry(i, { status: 'processing' });

        // Step 3: Send file to Python backend for extraction + chunking + summarization
        const fileContentBase64 = await fileToBase64(entry.file);
        const result = await processDocument({
          user_id: session.user.id,
          doc_id: docRecord.doc_id,
          file_url: filePath,
          file_name: entry.file.name,
          file_content_base64: fileContentBase64,
          file_type: entry.file.type || 'text/plain',
          domain: entry.domain,
        });

        // Step 4: Mark done in DB
        await supabase
          .from('documents')
          .update({ processing_status: 'done', summary_status: 'done' })
          .eq('doc_id', docRecord.doc_id);

        updateEntry(i, { status: 'done', chunks: result.chunks_stored });
      } catch (err: any) {
        updateEntry(i, { status: 'error', error: err.message || 'Unknown error' });
      }
    }

    setProcessing(false);
  };

  const allDone = entries.length > 0 && entries.every((e) => e.status === 'done');

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Upload Research Documents</h1>
        <p className="mt-2 text-gray-500">
          Upload files — the Python backend handles text extraction, chunking, embedding, and AI summarization.
        </p>
      </div>

      {/* Domain Selector */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 flex items-center gap-4">
        <Tag className="w-5 h-5 text-gray-400 flex-shrink-0" />
        <div className="flex-1">
          <label className="block text-sm font-semibold text-gray-700 mb-1">Default Domain Tag</label>
          <select
            value={globalDomain}
            onChange={(e) => setGlobalDomain(e.target.value)}
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {DOMAINS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="border-2 border-dashed border-gray-300 rounded-2xl p-14 flex flex-col items-center gap-4 bg-gray-50 hover:bg-blue-50/30 hover:border-blue-400 transition-all cursor-pointer group"
      >
        <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-gray-200 flex items-center justify-center group-hover:scale-105 transition-transform">
          <UploadCloud className="w-8 h-8 text-blue-500" />
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold text-gray-800">Drag &amp; drop files here</p>
          <p className="text-sm text-gray-500 mt-1">PDF, DOCX, TXT, CSV — up to 50 MB each</p>
        </div>
        <label className="mt-2 cursor-pointer bg-white border border-gray-300 rounded-xl px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition-colors">
          Browse files
          <input type="file" multiple className="hidden" onChange={handleFileInput} />
        </label>
      </div>

      {/* File List */}
      {entries.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-bold text-gray-900">Selected Files ({entries.length})</h2>
            {entries.some((e) => e.status === 'idle') && !processing && (
              <button
                onClick={processAll}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-xl text-sm font-medium shadow-sm transition-colors"
              >
                <CheckCircle className="w-4 h-4" /> Process All
              </button>
            )}
            {processing && (
              <div className="flex items-center gap-2 text-blue-600 text-sm font-medium">
                <Loader2 className="w-4 h-4 animate-spin" /> Processing…
              </div>
            )}
          </div>
          <ul className="divide-y divide-gray-100">
            {entries.map((entry, i) => (
              <li key={i} className="flex items-center gap-4 px-6 py-4">
                <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <File className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{entry.file.name}</p>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-xs text-gray-400">{(entry.file.size / 1024 / 1024).toFixed(2)} MB</span>
                    <select
                      value={entry.domain}
                      onChange={(e) => updateEntry(i, { domain: e.target.value })}
                      disabled={entry.status !== 'idle'}
                      className="text-xs border border-gray-200 rounded-lg px-2 py-0.5 bg-gray-50 focus:outline-none disabled:opacity-60"
                    >
                      {DOMAINS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  {entry.status === 'error' && (
                    <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {entry.error}
                    </p>
                  )}
                  {entry.status === 'done' && entry.chunks !== undefined && (
                    <p className="text-xs text-green-600 mt-1">{entry.chunks} chunks indexed</p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {['uploading', 'processing'].includes(entry.status) && (
                    <span className="text-xs px-2.5 py-1 bg-blue-100 text-blue-700 rounded-full font-medium flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />{statusLabel[entry.status]}
                    </span>
                  )}
                  {entry.status === 'done' && (
                    <span className="text-xs px-2.5 py-1 bg-green-100 text-green-700 rounded-full font-medium flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> Done
                    </span>
                  )}
                  {entry.status === 'error' && (
                    <span className="text-xs px-2.5 py-1 bg-red-100 text-red-700 rounded-full font-medium">Error</span>
                  )}
                  {entry.status === 'idle' && (
                    <><span className="text-xs px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full font-medium">Ready</span>
                    <button onClick={() => removeEntry(i)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button></>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {allDone && (
            <div className="px-6 py-4 bg-green-50 border-t border-green-100 flex items-center justify-between">
              <p className="text-sm text-green-700 font-medium">✅ All documents processed and indexed by the backend.</p>
              <Link to="/qa" className="text-sm bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl font-medium transition-colors">
                Start Researching →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
