'use client';
import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Connexion impossible');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-sand">
      <div className="hidden lg:flex w-1/2 bg-ocean relative overflow-hidden flex-col justify-between p-14">
        <div className="flex items-center gap-3 relative z-10">
          <span className="w-11 h-11 rounded-xl overflow-hidden shadow-soft flex items-center justify-center flex-shrink-0">
            <Image src="/logo-mark.png" alt="Maya" width={36} height={36} className="w-full h-full object-contain" priority />
          </span>
          <div className="text-sand text-xl font-display font-bold tracking-tight">Agence Maya</div>
        </div>

        <div className="relative z-10">
          <p className="text-ylang font-display italic text-lg mb-3">Espace interne — équipe Maya</p>
          <h1 className="text-sand text-4xl font-display font-bold leading-tight max-w-md">
            Toute la plateforme, sous contrôle.
          </h1>
          <p className="text-sand/70 mt-4 max-w-sm">
            Chauffeurs indépendants, agences, usagers et rendez-vous Maya Mwana — validez et
            supervisez tout depuis un seul endroit, réservé à l'équipe Maya.
          </p>
        </div>

        <div className="relative z-10 flex gap-8 text-sand/60 text-sm font-medium">
          <span>Chauffeurs</span>
          <span>Agences</span>
          <span>Usagers</span>
          <span>Rendez-vous</span>
        </div>

        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-lagoon/20" />
        <div className="absolute -top-16 -left-16 w-64 h-64 rounded-full bg-coral/10" />
        <div className="absolute top-1/3 -right-10 w-40 h-40 rounded-full bg-ylang/10" />
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <form onSubmit={handleSubmit} className="w-full max-w-sm">
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <span className="w-9 h-9 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0">
              <Image src="/logo-mark.png" alt="Maya" width={28} height={28} className="w-full h-full object-contain" priority />
            </span>
            <div>
              <div className="text-base font-display font-bold text-charcoal leading-tight">Agence Maya</div>
              <div className="text-[11px] text-coral italic leading-tight">Espace interne — équipe Maya</div>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-charcoal mb-1 font-display">Connexion équipe Maya</h2>
          <p className="text-slate mb-6 text-sm">Réservé aux administrateurs de la plateforme Maya.</p>

          {error && (
            <div className="bg-red-50 text-red-600 text-sm rounded-lg px-4 py-3 mb-4 animate-fade-in">{error}</div>
          )}

          <label className="text-xs font-semibold text-slate uppercase tracking-wide">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full mt-1 mb-4 px-4 py-3 rounded-xl border border-line bg-white text-sm focus:outline-none focus:ring-2 focus:ring-coral focus:border-transparent transition-shadow"
            placeholder="vous@exemple.com"
            required
          />

          <label className="text-xs font-semibold text-slate uppercase tracking-wide">Mot de passe</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full mt-1 mb-6 px-4 py-3 rounded-xl border border-line bg-white text-sm focus:outline-none focus:ring-2 focus:ring-coral focus:border-transparent transition-shadow"
            placeholder="••••••••"
            required
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-ocean text-white font-semibold py-3 rounded-full hover:bg-oceanDark transition-colors disabled:opacity-60"
          >
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  );
}
