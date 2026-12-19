import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderOpen,
  FileCheck2,
  ArrowLeftRight,
  ShieldAlert,
  Activity,
  ExternalLink,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    api
      .get('/dashboard/stats')
      .then((res) => setData(res.data))
      .catch((err) => addToast(err.response?.data?.error || 'Failed to load dashboard.', 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  if (loading) {
    return <div className="text-slate-400 py-12 text-center">Loading forensic telemetry...</div>;
  }

  const counts = data?.counts || {
    totalCases: 0,
    totalEvidence: 0,
    pendingTransfers: 0,
    failedVerifications: 0,
    tamperedCount: 0,
  };

  const chartData = [
    { name: 'Cases', value: counts.totalCases, color: '#38BDF8' },
    { name: 'Evidence', value: counts.totalEvidence, color: '#10B981' },
    { name: 'Pending Xfer', value: counts.pendingTransfers, color: '#F59E0B' },
    { name: 'Failed Checks', value: counts.failedVerifications, color: '#EF4444' },
  ];

  const kpis = [
    {
      label: 'Total Cases',
      value: counts.totalCases,
      icon: FolderOpen,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/30',
    },
    {
      label: 'Evidence Items',
      value: counts.totalEvidence,
      icon: FileCheck2,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    },
    {
      label: 'Pending Transfers',
      value: counts.pendingTransfers,
      icon: ArrowLeftRight,
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    },
    {
      label: 'Failed Verifications',
      value: counts.failedVerifications,
      icon: ShieldAlert,
      accent: 'text-red-400 bg-red-500/10 border-red-500/30',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Forensic Vault Dashboard</h2>
          <p className="text-sm text-slate-400">
            Real-time overview of cases, evidence integrity, custody transfers, and audit activity.
          </p>
        </div>
        <Link
          to="/cases"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 text-white text-sm font-semibold transition-colors"
        >
          <FolderOpen className="w-4 h-4" />
          Browse Cases
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{kpi.label}</p>
                <p className="text-3xl font-bold text-white mt-1">{kpi.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-lg border flex items-center justify-center ${kpi.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Evidence List + Activity/Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Evidence Table */}
        <div className="lg:col-span-2 bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
            <h3 className="font-semibold text-white">Vault Evidence Registry</h3>
            <span className="text-xs text-slate-400">{data?.evidenceList?.length || 0} items</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0B0F17] text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">File / Case</th>
                  <th className="px-4 py-3">Holder</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {data?.evidenceList?.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No evidence items uploaded yet.
                    </td>
                  </tr>
                ) : (
                  data?.evidenceList?.map((ev) => (
                    <tr key={ev._id} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{ev.originalName}</p>
                        <p className="text-xs text-slate-400 font-mono">
                          {ev.caseRef?.caseId} · {ev.sha256.slice(0, 14)}...
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-200">{ev.currentHolder?.name}</p>
                        <p className="text-xs text-slate-500">{ev.currentHolder?.role}</p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ev.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/evidence/${ev._id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#F97316] hover:underline"
                        >
                          Inspect <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right column: Chart + Recent Activity */}
        <div className="space-y-6">
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5">
            <h3 className="font-semibold text-white mb-3 text-sm">Vault Metrics Breakdown</h3>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B0F17',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-white text-sm flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#F97316]" />
                Recent Audit Activity
              </h3>
              <Link to="/audit" className="text-xs text-[#F97316] hover:underline">
                View All
              </Link>
            </div>
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {data?.recentActivity?.map((entry) => (
                <div key={entry._id} className="text-xs border-l-2 border-[#F97316]/50 pl-3 py-0.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-orange-300">{entry.action}</span>
                    <span className="text-slate-500">#{entry.index}</span>
                  </div>
                  <p className="text-slate-300">
                    {entry.actorName} ({entry.actorRole})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {new Date(entry.timestamp).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
