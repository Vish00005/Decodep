import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Upload, ArrowLeft, ExternalLink, FileCode2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';

export function CaseDetailPage() {
  const { id } = useParams();
  const [caseDoc, setCaseDoc] = useState(null);
  const [evidence, setEvidence] = useState([]);
  const [loading, setLoading] = useState(true);

  const [file, setFile] = useState(null);
  const [description, setDescription] = useState('');
  const [collectedBy, setCollectedBy] = useState('');
  const [collectedAt, setCollectedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [uploading, setUploading] = useState(false);

  const { user } = useAuth();
  const { addToast } = useToast();
  const canUpload = user?.role === 'Investigator' || user?.role === 'Admin';

  const loadCase = () => {
    api
      .get(`/cases/${id}`)
      .then((res) => {
        setCaseDoc(res.data.case);
        setEvidence(res.data.evidence);
      })
      .catch((err) => addToast(err.response?.data?.error || 'Failed to load case.', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCase();
  }, [id]);

  useEffect(() => {
    if (user && !collectedBy) {
      setCollectedBy(user.name);
    }
  }, [user, collectedBy]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      addToast('Please select a synthetic file to upload.', 'error');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('caseRef', id);
      formData.append('description', description);
      formData.append('collectedBy', collectedBy);
      formData.append('collectedAt', new Date(collectedAt).toISOString());

      const res = await api.post('/evidence', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setEvidence((prev) => [res.data.evidence, ...prev]);
      setFile(null);
      setDescription('');
      e.target.reset();
      addToast(`Uploaded & hashed: ${res.data.evidence.originalName}`, 'success');
    } catch (err) {
      addToast(err.response?.data?.error || 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return <div className="text-slate-400 py-12 text-center">Loading case details...</div>;
  }

  if (!caseDoc) {
    return <div className="text-red-400 py-12 text-center">Case not found.</div>;
  }

  return (
    <div className="space-y-6">
      <Link to="/cases" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Back to Cases
      </Link>

      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/30">
            {caseDoc.caseId}
          </span>
          <span className="text-xs text-slate-400">
            Created {new Date(caseDoc.createdAt).toLocaleString()} by {caseDoc.createdBy?.name}
          </span>
        </div>
        <h2 className="text-2xl font-bold text-white">{caseDoc.title}</h2>
        <p className="text-sm text-slate-300">{caseDoc.description}</p>
      </div>

      {canUpload && (
        <form
          onSubmit={handleUpload}
          className="bg-[#111827] border border-[#F97316]/40 rounded-xl p-5 space-y-4"
        >
          <h3 className="font-semibold text-white flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#F97316]" />
            Upload Synthetic Evidence File (Server-Side Streaming SHA-256)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 uppercase mb-1">Synthetic File (Max 25 MB)</label>
              <input
                type="file"
                required
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#F97316]/20 file:text-[#F97316] hover:file:bg-[#F97316]/30 cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 uppercase mb-1">Collected By</label>
              <input
                type="text"
                required
                value={collectedBy}
                onChange={(e) => setCollectedBy(e.target.value)}
                className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 uppercase mb-1">Collected At</label>
              <input
                type="datetime-local"
                required
                value={collectedAt}
                onChange={(e) => setCollectedAt(e.target.value)}
                className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 uppercase mb-1">Evidence Description</label>
              <input
                type="text"
                required
                placeholder="e.g., Synthetic CCTV access log export"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="px-5 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {uploading ? 'Streaming & Hashing...' : 'Upload & Seal Evidence'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="font-semibold text-white">Case Evidence Items</h3>
          <span className="text-xs text-slate-400">{evidence.length} total</span>
        </div>
        <div className="divide-y divide-slate-800">
          {evidence.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              No evidence uploaded to this case yet.
            </div>
          ) : (
            evidence.map((ev) => (
              <div
                key={ev._id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-800/30"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <FileCode2 className="w-4 h-4 text-[#F97316] shrink-0" />
                    <span className="font-semibold text-white">{ev.originalName}</span>
                    <StatusBadge status={ev.status} />
                  </div>
                  <p className="text-xs text-slate-400">{ev.description}</p>
                  <p className="text-xs font-mono text-slate-500 truncate">SHA-256: {ev.sha256}</p>
                  <p className="text-xs text-slate-400">
                    Holder: <span className="text-slate-200">{ev.currentHolder?.name}</span> ({ev.currentHolder?.role}) ·{' '}
                    {ev.size} bytes
                  </p>
                </div>
                <Link
                  to={`/evidence/${ev._id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white shrink-0"
                >
                  Open Vault Item <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
