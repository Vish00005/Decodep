import React, { useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, RefreshCw, Download, Skull } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function AuditLogPage() {
  const [entries, setEntries] = useState([]);
  const [chainStatus, setChainStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  const { user } = useAuth();
  const { addToast } = useToast();

  const loadAudit = () => {
    setLoading(true);
    api
      .get('/audit')
      .then((res) => {
        setEntries(res.data.entries);
        setChainStatus(res.data.chainStatus);
      })
      .catch((err) => addToast(err.response?.data?.error || 'Failed to load audit log.', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAudit();
  }, []);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const res = await api.get('/audit/verify');
      setChainStatus(res.data.chainStatus);
      addToast(
        res.data.chainStatus.valid
          ? 'Audit hash chain verified intact!'
          : `Audit chain BROKEN at index #${res.data.chainStatus.firstBrokenIndex}!`,
        res.data.chainStatus.valid ? 'success' : 'error'
      );
    } catch (err) {
      addToast(err.response?.data?.error || 'Chain verification failed.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleExportJson = async () => {
    try {
      const res = await api.get('/audit/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'evidencechain-audit-log.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      addToast('Failed to export JSON.', 'error');
    }
  };

  const handleSimulateTamper = async () => {
    try {
      const res = await api.post('/audit/dev/simulate-tamper', {});
      addToast(res.data.message, 'info');
      await handleVerifyChain();
      loadAudit();
    } catch (err) {
      addToast(err.response?.data?.error || 'Tamper simulation failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Tamper-Evident Audit Log</h2>
          <p className="text-sm text-slate-400">
            Append-only SHA-256 hash-chained ledger of every action in EvidenceChain.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleVerifyChain}
            disabled={verifying}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${verifying ? 'animate-spin' : ''}`} />
            Verify Audit Chain
          </button>
          <button
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export JSON
          </button>
          {user?.role === 'Admin' && (
            <button
              onClick={handleSimulateTamper}
              title="Dev/Demo Only: Mutates an audit entry directly in MongoDB"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-500/40 text-red-300 text-xs font-semibold cursor-pointer"
            >
              <Skull className="w-4 h-4" /> Simulate Tampering (Dev)
            </button>
          )}
        </div>
      </div>

      {/* Chain Status Banner */}
      {chainStatus && (
        <div
          className={`rounded-xl p-5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            chainStatus.valid
              ? 'bg-emerald-950/40 border-emerald-500/50'
              : 'bg-red-950/60 border-red-500/70'
          }`}
        >
          <div className="flex items-start gap-3">
            {chainStatus.valid ? (
              <ShieldCheck className="w-7 h-7 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-7 h-7 text-red-400 shrink-0 mt-0.5 animate-pulse" />
            )}
            <div>
              <h3
                className={`text-lg font-bold ${
                  chainStatus.valid ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                {chainStatus.valid
                  ? 'AUDIT CHAIN INTACT — NO TAMPERING DETECTED'
                  : `AUDIT CHAIN BROKEN AT ENTRY #${chainStatus.firstBrokenIndex}`}
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">{chainStatus.reason}</p>
            </div>
          </div>
          <div className="text-xs font-mono text-slate-400 shrink-0">
            <div>Entries: {chainStatus.totalEntries}</div>
            <div>Checked: {new Date(chainStatus.checkedAt).toLocaleTimeString()}</div>
          </div>
        </div>
      )}

      {/* Audit Entries Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B0F17] text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Idx</th>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">Prev Hash / Entry Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading audit ledger...
                  </td>
                </tr>
              ) : (
                entries.map((e) => {
                  const isBroken =
                    chainStatus && !chainStatus.valid && chainStatus.firstBrokenIndex === e.index;
                  return (
                    <tr
                      key={e._id}
                      className={isBroken ? 'bg-red-950/50 border-l-4 border-red-500' : 'hover:bg-slate-800/30'}
                    >
                      <td className="px-4 py-3 font-mono font-bold text-slate-200">#{e.index}</td>
                      <td className="px-4 py-3 text-slate-300 whitespace-nowrap">
                        {new Date(e.timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-200 font-medium">{e.actorName}</div>
                        <div className="text-[11px] text-slate-500">{e.actorRole}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono px-2 py-0.5 rounded bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/30">
                          {e.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-300 max-w-xs truncate">
                        {JSON.stringify(e.details)}
                      </td>
                      <td className="px-4 py-3 font-mono text-[10px] text-slate-400">
                        <div className="truncate max-w-[180px]" title={e.prevHash}>
                          P: {e.prevHash.slice(0, 16)}...
                        </div>
                        <div className="truncate max-w-[180px] text-slate-200" title={e.entryHash}>
                          H: {e.entryHash.slice(0, 16)}...
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
