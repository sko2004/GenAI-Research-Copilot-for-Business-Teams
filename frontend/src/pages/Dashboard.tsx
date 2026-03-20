import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  TrendingUp,
  AlertTriangle,
  MessageSquare,
  Upload,
  GitCompare,
  BarChart2,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useStore } from '../store/useStore';
import type { Document, QueryRecord } from '../types';

interface Stats {
  docs: number;
  queries: number;
  risks: number;
  trends: number;
}

export default function Dashboard() {
  const { session } = useStore();
  const [stats, setStats] = useState<Stats>({ docs: 0, queries: 0, risks: 0, trends: 0 });
  const [recentDocs, setRecentDocs] = useState<Document[]>([]);
  const [recentQueries, setRecentQueries] = useState<QueryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!session?.user) return;
    setLoading(true);

    const userId = session.user.id;

    const [{ count: docsCount }, { count: queriesCount }, { data: docs }, { data: queries }] =
      await Promise.all([
        supabase.from('documents').select('*', { count: 'exact', head: true }).eq('user_id', userId),
        supabase.from('queries').select('*', { count: 'exact', head: true }).eq('user_id', userId),
        supabase
          .from('documents')
          .select('*')
          .eq('user_id', userId)
          .order('upload_time', { ascending: false })
          .limit(5),
        supabase
          .from('queries')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(5),
      ]);

    setStats({
      docs: docsCount ?? 0,
      queries: queriesCount ?? 0,
      risks: 4,    // Would come from summaries aggregation
      trends: 7,   // Would come from trend_reports aggregation
    });
    setRecentDocs((docs ?? []) as Document[]);
    setRecentQueries((queries ?? []) as QueryRecord[]);
    setLoading(false);
  }, [session]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const statCards = [
    {
      label: 'Documents Uploaded',
      value: stats.docs,
      icon: FileText,
      color: 'from-blue-500 to-blue-600',
      bg: 'bg-blue-50',
      link: '/documents',
    },
    {
      label: 'Research Queries',
      value: stats.queries,
      icon: MessageSquare,
      color: 'from-violet-500 to-violet-600',
      bg: 'bg-violet-50',
      link: '/qa',
    },
    {
      label: 'Risk Flags Identified',
      value: stats.risks,
      icon: AlertTriangle,
      color: 'from-amber-500 to-orange-500',
      bg: 'bg-amber-50',
      link: '/qa',
    },
    {
      label: 'Market Trends Found',
      value: stats.trends,
      icon: TrendingUp,
      color: 'from-emerald-500 to-green-600',
      bg: 'bg-emerald-50',
      link: '/trends',
    },
  ];

  const quickActions = [
    { label: 'Upload Documents', icon: Upload, to: '/upload', color: 'bg-blue-600 hover:bg-blue-700' },
    { label: 'Research Q&A', icon: MessageSquare, to: '/qa', color: 'bg-violet-600 hover:bg-violet-700' },
    { label: 'Compare Competitors', icon: GitCompare, to: '/comparison', color: 'bg-indigo-600 hover:bg-indigo-700' },
    { label: 'Trend Analysis', icon: BarChart2, to: '/trends', color: 'bg-emerald-600 hover:bg-emerald-700' },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'done': return 'bg-green-100 text-green-700';
      case 'processing': return 'bg-blue-100 text-blue-700';
      case 'error': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Good{new Date().getHours() < 12 ? ' morning' : ' afternoon'},{' '}
          {session?.user?.user_metadata?.full_name?.split(' ')[0] ?? 'Analyst'} 👋
        </h1>
        <p className="mt-1 text-gray-500">Here's an overview of your research intelligence workspace.</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} to={card.link} className="group bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-3">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center shadow-sm`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500 transition-colors" />
              </div>
              <p className="text-3xl font-bold text-gray-900">{card.value}</p>
              <p className="text-sm text-gray-500 mt-1">{card.label}</p>
            </Link>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.label}
                to={action.to}
                className={`flex flex-col items-center gap-2 py-4 px-3 rounded-xl text-white text-sm font-medium transition-all ${action.color} shadow-sm hover:shadow-md`}
              >
                <Icon className="w-6 h-6" />
                {action.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Documents */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-500" />
              Recent Documents
            </h2>
            <Link to="/documents" className="text-sm text-blue-600 hover:underline">View all</Link>
          </div>
          {recentDocs.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <FileText className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No documents yet. Upload your first file.</p>
              <Link to="/upload" className="mt-3 inline-block text-sm text-blue-600 font-medium hover:underline">Upload →</Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {recentDocs.map((doc) => (
                <li key={doc.doc_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4 text-blue-600" />
                    </div>
                    <p className="text-sm font-medium text-gray-900 truncate">{doc.file_name}</p>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium flex-shrink-0 ml-2 ${getStatusBadge(doc.processing_status)}`}>
                    {doc.processing_status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Queries */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-violet-500" />
              Recent Research Queries
            </h2>
            <Link to="/qa" className="text-sm text-blue-600 hover:underline">Open Q&A</Link>
          </div>
          {recentQueries.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <MessageSquare className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No queries yet. Ask your first research question.</p>
              <Link to="/qa" className="mt-3 inline-block text-sm text-blue-600 font-medium hover:underline">Start researching →</Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {recentQueries.map((q) => (
                <li key={q.query_id} className="p-3 bg-gray-50 rounded-xl">
                  <p className="text-sm font-medium text-gray-900 line-clamp-2">"{q.query_text}"</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-xs px-2 py-0.5 bg-violet-100 text-violet-700 rounded-full font-medium">
                      {q.query_type.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-gray-400">
                      {new Date(q.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
