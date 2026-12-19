import React, { useEffect, useState } from 'react';
import { FileText, Download, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';

export function ReportsPage() {
  const [evidence, setEvidence] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    api
      .get('/evidence')
      .then((res) => setEvidence(res.data.evidence))
      .catch((err) => addToast(err.response?.data?.error || 'Failed to load evidence.', 'error'))
      .finally(() => setLoading(false));
  }, []);

  const downloadPdf = async (ev) => {
    try {
      const res = await api.get(`/reports/evidence/${ev._id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `custody-report-${ev.caseRef?.caseId || 'case'}-${ev._id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      addToast('Chain of Custody PDF exported.', 'success');
    } catch {
      addToast('Failed to export PDF report.', 'error');
    }
  };

  const downloadAuditJson = async () => {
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
      addToast('Audit log JSON exported.', 'success');
    } catch {
      addToast('Failed to export audit JSON.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Forensic Reports</h2>
          <p className="text-sm text-slate-400">
            Export Chain of Custody PDF reports per evidence item or the full JSON audit ledger.
          </p>
        </div>
        <button
          onClick={downloadAuditJson}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export Full Audit Log (JSON)
        </button>
      </div>

      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h3 className="font-semibold text-white text-sm">Per-Evidence Chain of Custody PDF Reports</h3>
        </div>
        {loading ? (
          <div className="p-8 text-center text-slate-400">Loading evidence items...</div>
        ) : evidence.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No evidence items available.</div>
        ) : (
          <div className="divide-y divide-slate-800">
            {evidence.map((ev) => (
              <div
                key={ev._id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-800/30"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-semibold text-white">{ev.originalName}</span>
                    <StatusBadge status={ev.status} />
                  </div>
                  <p className="text-xs font-mono text-slate-400">
                    {ev.caseRef?.caseId} · SHA-256: {ev.sha256.slice(0, 24)}...
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/evidence/${ev._id}`}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 inline-flex items-center gap-1"
                  >
                    View <ExternalLink className="w-3 h-3" />
                  </Link>
                  <button
                    onClick={() => downloadPdf(ev)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#F97316] hover:bg-orange-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" /> Download PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
