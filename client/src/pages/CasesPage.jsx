import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderPlus, FolderOpen, ChevronRight } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function CasesPage() {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [caseId, setCaseId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { user } = useAuth();
  const { addToast } = useToast();
  const canCreate = user?.role === 'Investigator' || user?.role === 'Admin';

  const fetchCases = () => {
    api
      .get('/cases')
      .then((res) => setCases(res.data.cases))
      .catch((err) => addToast(err.response?.data?.error || 'Failed to load cases.', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCases();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/cases', { caseId, title, description });
      setCases((prev) => [{ ...res.data.case, evidenceCount: 0 }, ...prev]);
      setCaseId('');
      setTitle('');
      setDescription('');
      setShowForm(false);
      addToast(`Case ${res.data.case.caseId} created.`, 'success');
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to create case.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Cases</h2>
          <p className="text-sm text-slate-400">Manage investigation cases and their digital evidence items.</p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            {showForm ? 'Cancel' : 'New Case'}
          </button>
        )}
      </div>

      {showForm && canCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-[#111827] border border-[#F97316]/40 rounded-xl p-5 space-y-4"
        >
          <h3 className="font-semibold text-white">Create Synthetic Investigation Case</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 uppercase mb-1">Case ID</label>
              <input
                type="text"
                required
                placeholder="CASE-2026-002"
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-[#F97316]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 uppercase mb-1">Title</label>
              <input
                type="text"
                required
                placeholder="Synthetic CCTV Log Analysis"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 uppercase mb-1">Description</label>
            <textarea
              required
              rows={3}
              placeholder="Describe the synthetic case scope..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#F97316]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Creating...' : 'Create Case'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-slate-400 py-10 text-center">Loading cases...</div>
      ) : cases.length === 0 ? (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-10 text-center text-slate-500">
          No cases found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cases.map((c) => (
            <Link
              key={c._id}
              to={`/cases/${c._id}`}
              className="bg-[#111827] border border-slate-800 hover:border-[#F97316]/50 rounded-xl p-5 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono px-2.5 py-1 rounded bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/30">
                    {c.caseId}
                  </span>
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <FolderOpen className="w-3.5 h-3.5" />
                    {c.evidenceCount} files
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-white">{c.title}</h3>
                <p className="text-sm text-slate-400 line-clamp-2">{c.description}</p>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-800/80">
                <span>Created by {c.createdBy?.name || 'Unknown'}</span>
                <span className="text-[#F97316] font-medium inline-flex items-center gap-1">
                  Open Case <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
