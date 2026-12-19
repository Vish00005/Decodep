import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle, Ban, ExternalLink } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';

export function TransfersPage() {
  const [transfers, setTransfers] = useState([]);
  const [tab, setTab] = useState('inbox');
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { addToast } = useToast();

  const loadTransfers = (activeTab = tab) => {
    setLoading(true);
    api
      .get(`/transfers?box=${activeTab}`)
      .then((res) => setTransfers(res.data.transfers))
      .catch((err) => addToast(err.response?.data?.error || 'Failed to load transfers.', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTransfers(tab);
  }, [tab]);

  const handleAction = async (transferId, action) => {
    try {
      const res = await api.post(`/transfers/${transferId}/${action}`);
      if (action === 'acknowledge') {
        const passed = res.data.transfer?.integrityAtHandover?.passed;
        addToast(
          passed
            ? 'Transfer acknowledged! Handover integrity check PASSED.'
            : 'Transfer acknowledged, but handover integrity check FAILED!',
          passed ? 'success' : 'error'
        );
      } else {
        addToast(`Transfer ${action}ed.`, 'info');
      }
      loadTransfers(tab);
    } catch (err) {
      addToast(err.response?.data?.error || `Failed to ${action} transfer.`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Transfers Inbox</h2>
        <p className="text-sm text-slate-400">
          Custody changes only when the recipient acknowledges. Acknowledgement automatically runs a SHA-256
          verification.
        </p>
      </div>

      <div className="flex gap-2 border-b border-slate-800 pb-2">
        {[
          { key: 'inbox', label: 'Incoming (My Inbox)' },
          { key: 'outgoing', label: 'Outgoing' },
          { key: 'all', label: 'All Transfers' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              tab === t.key
                ? 'bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/40'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-slate-400 py-10 text-center">Loading transfers...</div>
      ) : transfers.length === 0 ? (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-10 text-center text-slate-500 text-sm">
          No transfers found in this view.
        </div>
      ) : (
        <div className="space-y-3">
          {transfers.map((t) => {
            const isRecipient = String(t.to?._id) === String(user?._id);
            const isSender = String(t.from?._id) === String(user?._id);
            return (
              <div
                key={t._id}
                className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-semibold text-white">
                      {t.evidenceRef?.originalName || 'Evidence Item'}
                    </span>
                    <StatusBadge status={t.status} />
                    {t.evidenceRef?.caseRef?.caseId && (
                      <span className="text-xs font-mono text-slate-400">{t.evidenceRef.caseRef.caseId}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">
                    From <span className="font-medium text-white">{t.from?.name}</span> ({t.from?.role}) → To{' '}
                    <span className="font-medium text-white">{t.to?.name}</span> ({t.to?.role})
                  </p>
                  <p className="text-xs text-slate-400">Reason: {t.reason}</p>
                  {t.integrityAtHandover?.passed !== null && t.integrityAtHandover?.passed !== undefined && (
                    <div className="flex items-center gap-2 text-xs pt-1">
                      <span className="text-slate-400">Handover Integrity:</span>
                      <StatusBadge status={t.integrityAtHandover.passed ? 'PASS' : 'FAIL'} />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {t.evidenceRef?._id && (
                    <Link
                      to={`/evidence/${t.evidenceRef._id}`}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1"
                    >
                      Inspect <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                  {t.status === 'PENDING' && isRecipient && (
                    <>
                      <button
                        onClick={() => handleAction(t._id, 'acknowledge')}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledge &amp; Verify
                      </button>
                      <button
                        onClick={() => handleAction(t._id, 'reject')}
                        className="px-3.5 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </>
                  )}
                  {t.status === 'PENDING' && (isSender || user?.role === 'Admin') && !isRecipient && (
                    <button
                      onClick={() => handleAction(t._id, 'cancel')}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
