import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  Upload,
  Send,
  FileText,
  Download,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';

export function EvidenceDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [evidence, setEvidence] = useState(null);
  const [transfers, setTransfers] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [lastVerification, setLastVerification] = useState(null);

  const [externalFile, setExternalFile] = useState(null);
  const [verifyingExternal, setVerifyingExternal] = useState(false);

  const [toUserId, setToUserId] = useState('');
  const [reason, setReason] = useState('');
  const [transferring, setTransferring] = useState(false);

  const loadData = async () => {
    try {
      const [evRes, usersRes] = await Promise.all([
        api.get(`/evidence/${id}`),
        api.get('/auth/users'),
      ]);
      setEvidence(evRes.data.evidence);
      setTransfers(evRes.data.transfers);
      setVerifications(evRes.data.verifications);
      setUsers(usersRes.data.users);
      if (evRes.data.verifications?.length > 0 && !lastVerification) {
        setLastVerification(evRes.data.verifications[0]);
      }
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load evidence details.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const copyHash = () => {
    if (!evidence) return;
    navigator.clipboard.writeText(evidence.sha256);
    setCopied(true);
    addToast('SHA-256 hash copied to clipboard.', 'info');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleVerifyStored = async () => {
    setVerifying(true);
    try {
      const res = await api.post(`/evidence/${id}/verify`);
      const v = res.data.verification;
      setLastVerification(v);
      setVerifications((prev) => [v, ...prev]);
      setEvidence((prev) => ({ ...prev, status: res.data.evidenceStatus }));
      addToast(
        v.result === 'PASS'
          ? 'Integrity check PASSED: stored file matches SHA-256.'
          : 'INTEGRITY FAILURE: stored file hash mismatch!',
        v.result === 'PASS' ? 'success' : 'error'
      );
    } catch (err) {
      addToast(err.response?.data?.error || 'Verification failed.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyExternal = async (e) => {
    e.preventDefault();
    if (!externalFile) {
      addToast('Select an external file copy first.', 'error');
      return;
    }
    setVerifyingExternal(true);
    try {
      const formData = new FormData();
      formData.append('file', externalFile);
      const res = await api.post(`/evidence/${id}/verify-external`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const v = res.data.verification;
      setLastVerification(v);
      setVerifications((prev) => [v, ...prev]);
      addToast(
        v.result === 'PASS'
          ? 'External copy MATCHES recorded SHA-256!'
          : 'External copy DOES NOT MATCH recorded SHA-256!',
        v.result === 'PASS' ? 'success' : 'error'
      );
    } catch (err) {
      addToast(err.response?.data?.error || 'External verification failed.', 'error');
    } finally {
      setVerifyingExternal(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    if (!toUserId || !reason.trim()) return;
    setTransferring(true);
    try {
      await api.post('/transfers', {
        evidenceRef: id,
        toUserId,
        reason,
      });
      setReason('');
      setToUserId('');
      addToast('Custody transfer initiated. Awaiting recipient acknowledgement.', 'success');
      await loadData();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to initiate transfer.', 'error');
    } finally {
      setTransferring(false);
    }
  };

  const downloadBlob = async (url, filename) => {
    try {
      const res = await api.get(url, { responseType: 'blob' });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      addToast('Download failed.', 'error');
    }
  };

  if (loading) {
    return <div className="text-slate-400 py-12 text-center">Loading evidence vault record...</div>;
  }

  if (!evidence) {
    return <div className="text-red-400 py-12 text-center">Evidence item not found.</div>;
  }

  const isCurrentHolder = String(evidence.currentHolder?._id) === String(user?._id);
  const canInitiateTransfer =
    (isCurrentHolder || user?.role === 'Admin') &&
    ['Investigator', 'Custodian', 'Admin'].includes(user?.role) &&
    !transfers.some((t) => t.status === 'PENDING');

  const eligibleRecipients = users.filter((u) => String(u._id) !== String(evidence.currentHolder?._id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/cases/${evidence.caseRef?._id}`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Case {evidence.caseRef?.caseId}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => downloadBlob(`/evidence/${id}/download`, evidence.originalName)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download File
          </button>
          <button
            onClick={() =>
              downloadBlob(`/reports/evidence/${id}/pdf`, `custody-report-${evidence.caseRef?.caseId}.pdf`)
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 text-xs font-semibold text-white cursor-pointer"
          >
            <FileText className="w-4 h-4" /> Export PDF Report
          </button>
        </div>
      </div>

      {/* Header + Hash + QR */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-4 gap-6 items-center">
        <div className="lg:col-span-3 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold text-white break-all">{evidence.originalName}</h2>
            <StatusBadge status={evidence.status} />
          </div>
          <p className="text-sm text-slate-300">{evidence.description}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs pt-1">
            <div className="bg-[#0B0F17] p-3 rounded-lg border border-slate-800">
              <span className="text-slate-500 block">Current Holder</span>
              <span className="text-slate-100 font-medium">
                {evidence.currentHolder?.name} ({evidence.currentHolder?.role})
              </span>
            </div>
            <div className="bg-[#0B0F17] p-3 rounded-lg border border-slate-800">
              <span className="text-slate-500 block">Collected By / At</span>
              <span className="text-slate-100 font-medium">
                {evidence.collectedBy} · {new Date(evidence.collectedAt).toLocaleDateString()}
              </span>
            </div>
            <div className="bg-[#0B0F17] p-3 rounded-lg border border-slate-800">
              <span className="text-slate-500 block">MIME / Size / Stored ID</span>
              <span className="text-slate-100 font-mono">
                {evidence.mimeType} · {evidence.size} B
              </span>
              <span className="text-slate-500 font-mono text-[10px] block truncate">{evidence.storedName}</span>
            </div>
          </div>

          <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] uppercase tracking-wider text-slate-500 block">
                Recorded SHA-256 Fingerprint
              </span>
              <code className="text-xs sm:text-sm text-[#F97316] font-mono break-all">{evidence.sha256}</code>
            </div>
            <button
              onClick={copyHash}
              className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center bg-white p-3 rounded-xl w-fit mx-auto">
          <QRCodeSVG value={evidence.sha256} size={132} />
          <span className="text-[10px] font-mono text-slate-800 mt-1.5 font-semibold">SHA-256 QR</span>
        </div>
      </div>

      {/* Integrity Verification Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="font-semibold text-white">Integrity Verification</h3>
          <p className="text-xs text-slate-400">
            Re-hash the stored file on disk or test an external copy without saving it. Every check is recorded in the
            tamper-evident audit log.
          </p>

          <button
            onClick={handleVerifyStored}
            disabled={verifying}
            className="w-full py-2.5 px-4 rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {verifying ? 'Re-hashing Stored File...' : 'Verify Stored File Integrity'}
          </button>

          <form onSubmit={handleVerifyExternal} className="pt-3 border-t border-slate-800 space-y-3">
            <label className="block text-xs font-medium text-slate-300">
              Verify an External Copy (hashed in-stream, never stored)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="file"
                onChange={(e) => setExternalFile(e.target.files?.[0] || null)}
                className="flex-1 text-xs text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 cursor-pointer"
              />
              <button
                type="submit"
                disabled={verifyingExternal}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {verifyingExternal ? 'Checking...' : 'Verify Copy'}
              </button>
            </div>
          </form>

          {lastVerification && (
            <div
              className={`rounded-xl p-4 border-2 space-y-2 ${
                lastVerification.result === 'PASS'
                  ? 'bg-emerald-950/50 border-emerald-500/60'
                  : 'bg-red-950/60 border-red-500/70'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {lastVerification.result === 'PASS' ? (
                    <ShieldCheck className="w-6 h-6 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="w-6 h-6 text-red-400" />
                  )}
                  <span
                    className={`text-lg font-bold ${
                      lastVerification.result === 'PASS' ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    VERIFICATION {lastVerification.result}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-300">
                  {lastVerification.verificationType} · {new Date(lastVerification.createdAt).toLocaleString()}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 text-[11px] font-mono">
                <div className="bg-black/40 p-2 rounded">
                  <span className="text-slate-400 block">Expected SHA-256:</span>
                  <span className="text-slate-200 break-all">{lastVerification.expectedHash}</span>
                </div>
                <div className="bg-black/40 p-2 rounded">
                  <span className="text-slate-400 block">Computed SHA-256:</span>
                  <span
                    className={`break-all ${
                      lastVerification.result === 'PASS' ? 'text-emerald-300' : 'text-red-300 font-bold'
                    }`}
                  >
                    {lastVerification.computedHash}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chain of Custody Transfer & Timeline */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
          <h3 className="font-semibold text-white">Chain of Custody Timeline</h3>

          {canInitiateTransfer && (
            <form onSubmit={handleTransfer} className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-3">
              <p className="text-xs font-semibold text-[#F97316] uppercase tracking-wider">
                Initiate Custody Transfer
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  required
                  value={toUserId}
                  onChange={(e) => setToUserId(e.target.value)}
                  className="bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F97316]"
                >
                  <option value="">Select recipient...</option>
                  {eligibleRecipients.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Transfer reason..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>
              <button
                type="submit"
                disabled={transferring}
                className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {transferring ? 'Requesting...' : 'Request Transfer'}
              </button>
            </form>
          )}

          {/* Timeline */}
          <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
            <div className="relative">
              <span className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-[#F97316]/20 border border-[#F97316] flex items-center justify-center">
                <CheckCircle2 className="w-3 h-3 text-[#F97316]" />
              </span>
              <p className="text-xs font-semibold text-white">Initial Evidence Seal &amp; Upload</p>
              <p className="text-xs text-slate-400">
                Collected by {evidence.collectedBy} · {new Date(evidence.createdAt).toLocaleString()}
              </p>
            </div>

            {transfers.map((t) => (
              <div key={t._id} className="relative bg-[#0B0F17] border border-slate-800 rounded-lg p-3 space-y-1.5">
                <span className="absolute -left-[29px] top-3 w-5 h-5 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center">
                  <Clock className="w-3 h-3 text-slate-300" />
                </span>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-white">
                    {t.from?.name} → {t.to?.name} ({t.to?.role})
                  </span>
                  <StatusBadge status={t.status} />
                </div>
                <p className="text-xs text-slate-400">Reason: {t.reason}</p>
                <p className="text-[11px] text-slate-500">
                  Requested: {new Date(t.createdAt).toLocaleString()}
                  {t.resolvedAt ? ` · Resolved: ${new Date(t.resolvedAt).toLocaleString()}` : ''}
                </p>
                {t.integrityAtHandover && t.integrityAtHandover.passed !== null && (
                  <div className="pt-1 flex items-center gap-2 text-[11px] font-mono">
                    <span className="text-slate-400">Handover Hash Check:</span>
                    <StatusBadge status={t.integrityAtHandover.passed ? 'PASS' : 'FAIL'} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Verification History Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h3 className="font-semibold text-white text-sm">Verification History ({verifications.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B0F17] text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Performed By</th>
                <th className="px-4 py-3">Result</th>
                <th className="px-4 py-3">Computed Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {verifications.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    No verifications recorded yet.
                  </td>
                </tr>
              ) : (
                verifications.map((v) => (
                  <tr key={v._id}>
                    <td className="px-4 py-3 text-slate-300">{new Date(v.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-slate-300">{v.verificationType}</td>
                    <td className="px-4 py-3 text-slate-300">
                      {v.performedBy?.name} ({v.performedBy?.role})
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={v.result} />
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-400">{v.computedHash}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
