import React from 'react';
import { ShieldCheck, Clock, ShieldAlert, CheckCircle2, XCircle } from 'lucide-react';

export function StatusBadge({ status }) {
  switch (status) {
    case 'Verified':
    case 'PASS':
    case 'ACKNOWLEDGED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          <ShieldCheck className="w-3.5 h-3.5" />
          {status}
        </span>
      );
    case 'Pending Transfer':
    case 'PENDING':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
          <Clock className="w-3.5 h-3.5" />
          {status}
        </span>
      );
    case 'TAMPERED':
    case 'FAIL':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-500/20 text-red-400 border border-red-500/50 animate-pulse">
          <ShieldAlert className="w-3.5 h-3.5" />
          {status}
        </span>
      );
    case 'REJECTED':
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-700/60 text-slate-300 border border-slate-600">
          <XCircle className="w-3.5 h-3.5" />
          {status}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {status}
        </span>
      );
  }
}
