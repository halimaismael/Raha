'use client';
import { useEffect, useState } from 'react';
import DashboardShell from '../../components/DashboardShell';
import EmptyState from '../../components/EmptyState';
import Badge from '../../components/Badge';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

interface Doc { id: string; kind: string; status: string; rejectReason?: string | null }
interface App {
  id: string; reference: string; status: string; program: string; address?: string | null;
  brand?: string | null; model?: string | null; year?: number | null; plate?: string | null; color?: string | null; vehicleType: string;
  submittedAt?: string | null;
  driver: { id: string; firstName: string; lastName: string; phone: string; email?: string | null; countryId: string; photoUrl?: string | null };
  documents: Doc[];
}

const KIND: Record<string, string> = { ID: "Pièce d'identité", LICENSE: 'Permis de conduire', REGISTRATION: 'Carte grise', INSURANCE: 'Assurance', INSPECTION: 'Contrôle technique' };
const REQUIRED = ['ID', 'LICENSE', 'REGISTRATION', 'INSURANCE'];

export default function DriveApplicationsPage() {
  const [items, setItems] = useState<App[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ title: string; src: string } | null>(null);
  const { countryOf } = useAuth();

  async function load() {
    setLoading(true); setError(null);
    try { const { data } = await api.get('/drive/admin/applications'); setItems(data); }
    catch (e: any) { setError(e?.response?.data?.message || 'Erreur lors du chargement'); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function view(d: Doc) {
    try { const { data } = await api.get(`/drive/admin/documents/${d.id}`); setPreview({ title: KIND[d.kind] || d.kind, src: data.fileData }); }
    catch (e: any) { alert(e?.response?.data?.message || 'Document introuvable'); }
  }
  async function review(d: Doc, status: 'VALIDATED' | 'REJECTED') {
    let reason: string | undefined;
    if (status === 'REJECTED') { const r = prompt('Motif du refus (visible par le chauffeur) :', 'Document illisible'); if (r === null) return; reason = r; }
    setBusy(d.id);
    try { await api.patch(`/drive/admin/documents/${d.id}`, { status, reason }); await load(); }
    catch (e: any) { alert(e?.response?.data?.message || 'Erreur'); } finally { setBusy(null); }
  }
  async function approve(a: App) {
    if (!confirm(`Valider ${a.driver.firstName} ${a.driver.lastName} ? Un identifiant RAHA-CH sera créé et il pourra recevoir des courses.`)) return;
    setBusy(a.id);
    try { const { data } = await api.post(`/drive/admin/applications/${a.id}/approve`); alert(`Chauffeur validé : ${data.professionalCode}`); await load(); }
    catch (e: any) { alert(e?.response?.data?.message || 'Erreur'); } finally { setBusy(null); }
  }
  async function reject(a: App) {
    const r = prompt('Motif du refus du dossier :', 'Dossier non conforme');
    if (r === null) return;
    setBusy(a.id);
    try { await api.post(`/drive/admin/applications/${a.id}/reject`, { reason: r }); await load(); }
    catch (e: any) { alert(e?.response?.data?.message || 'Erreur'); } finally { setBusy(null); }
  }

  return (
    <DashboardShell title="Candidatures Raha Drive" subtitle="Vérifiez les documents des chauffeurs inscrits depuis l'app Raha Drive, puis validez le dossier">
      {loading && <p className="text-slate">Chargement...</p>}
      {!loading && error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4 mb-6">{error}</div>}
      {!loading && !error && items.length === 0 && <EmptyState message="Aucune candidature à vérifier pour le moment." />}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {items.map((a) => {
          const allOk = REQUIRED.every((k) => a.documents.find((d) => d.kind === k)?.status === 'VALIDATED');
          return (
            <div key={a.id} className="bg-white rounded-2xl border border-line p-6">
              <div className="flex items-center justify-between mb-2">
                <div className="font-bold text-charcoal">{a.driver.firstName} {a.driver.lastName}</div>
                <Badge label={a.program === 'ELLES' ? 'Raha Elles' : 'Raha Drive'} tone="info" />
              </div>
              <div className="text-sm text-slate">{countryOf(a.driver.countryId)?.flag} {countryOf(a.driver.countryId)?.name || a.driver.countryId} · {a.driver.phone}{a.driver.email ? ` · ${a.driver.email}` : ''}</div>
              <div className="text-xs text-slate mt-1">Dossier {a.reference}{a.address ? ` · ${a.address}` : ''}</div>
              <div className="text-sm text-charcoal mt-3 bg-sand rounded-lg px-3 py-2">
                {a.brand} {a.model} {a.year} · {a.plate}{a.color ? ` · ${a.color}` : ''} · {a.vehicleType === 'TAXI' ? 'Taxi' : 'Voiture'}
              </div>
              <div className="mt-4 space-y-2">
                {a.documents.map((d) => (
                  <div key={d.id} className="flex items-center gap-2 text-sm border border-line rounded-xl px-3 py-2">
                    <div className="flex-1">
                      <div className="font-medium text-charcoal">{KIND[d.kind] || d.kind}</div>
                      {d.rejectReason && <div className="text-xs text-red-600">{d.rejectReason}</div>}
                    </div>
                    <Badge label={d.status === 'VALIDATED' ? 'Validé' : d.status === 'REJECTED' ? 'Refusé' : 'À vérifier'} tone={d.status === 'VALIDATED' ? 'success' : d.status === 'REJECTED' ? 'danger' : 'warning'} />
                    <button onClick={() => view(d)} className="text-xs font-semibold text-ocean underline">Voir</button>
                    <button onClick={() => review(d, 'VALIDATED')} disabled={busy === d.id} className="text-xs font-semibold text-green-700 disabled:opacity-50">Valider</button>
                    <button onClick={() => review(d, 'REJECTED')} disabled={busy === d.id} className="text-xs font-semibold text-red-600 disabled:opacity-50">Refuser</button>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-3 mt-5 pt-4 border-t border-line">
                <button onClick={() => approve(a)} disabled={busy === a.id || !allOk} title={allOk ? '' : 'Validez d\'abord tous les documents obligatoires'} className="flex-1 bg-ocean text-white font-semibold py-2 rounded-full text-xs disabled:opacity-40">Valider le dossier</button>
                <button onClick={() => reject(a)} disabled={busy === a.id} className="flex-1 bg-white border border-red-200 text-red-600 font-semibold py-2 rounded-full text-xs disabled:opacity-50">Refuser le dossier</button>
              </div>
            </div>
          );
        })}
      </div>
      {preview && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6" onClick={() => setPreview(null)}>
          <div className="bg-white rounded-2xl p-4 max-w-3xl max-h-full overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="font-bold mb-2">{preview.title}</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.src} alt={preview.title} className="max-h-[75vh] mx-auto" />
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
