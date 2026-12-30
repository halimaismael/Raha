'use client';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../lib/api';
import { CountryLite, COUNTRY_FILTER_KEY, getCountryFilter } from '../lib/countries';

interface Admin { id: string; name: string; email: string; scope?: 'GLOBAL' | 'COUNTRY'; countryId?: string | null }

interface AuthContextValue {
  admin: Admin | null;
  loading: boolean;
  isGlobal: boolean;
  countries: CountryLite[];
  countryFilter: string;
  setCountryFilter: (id: string) => void;
  countryOf: (id?: string | null) => CountryLite | undefined;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);
  const [countries, setCountries] = useState<CountryLite[]>([]);
  const [countryFilter, setFilterState] = useState('KM');

  useEffect(() => {
    const stored = localStorage.getItem('raha_ops_admin');
    if (stored) setAdmin(JSON.parse(stored));
    setFilterState(getCountryFilter());
    setLoading(false);
  }, []);

  // Liste des pays (devise, fuseau...) pour l'affichage et les filtres.
  useEffect(() => {
    if (!admin) return;
    let cancelled = false;
    const load = (attempt: number) =>
      api.get('/countries').then(({ data }) => { if (!cancelled) setCountries(data); }).catch(() => {
        if (!cancelled && attempt < 4) setTimeout(() => load(attempt + 1), 3000 * (attempt + 1));
      });
    load(0);
    return () => { cancelled = true; };
  }, [admin]);

  // Un token sans scope (ancien compte) est traité comme global, comme côté serveur.
  const isGlobal = !!admin && (admin.scope || 'GLOBAL') === 'GLOBAL';

  function setCountryFilter(id: string) {
    // '' = tous les pays ; sinon le pays choisi (Comores par défaut).
    localStorage.setItem(COUNTRY_FILTER_KEY, id || 'ALL');
    setFilterState(id);
  }

  function countryOf(id?: string | null) {
    return countries.find((c) => c.id === (id || 'KM'));
  }

  async function login(email: string, password: string) {
    const { data } = await api.post('/auth/super-admin/login', { email, password });
    localStorage.setItem('raha_ops_token', data.token);
    localStorage.setItem('raha_ops_admin', JSON.stringify(data.admin));
    setAdmin(data.admin);
  }

  function logout() {
    localStorage.removeItem('raha_ops_token');
    localStorage.removeItem('raha_ops_admin');
    localStorage.removeItem(COUNTRY_FILTER_KEY);
    setFilterState('KM');
    setAdmin(null);
  }

  return (
    <AuthContext.Provider value={{ admin, loading, isGlobal, countries, countryFilter, setCountryFilter, countryOf, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

// Hook pour protéger les pages du dashboard
export function useRequireAuth() {
  const { admin, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !admin) router.replace('/login');
  }, [loading, admin]);
  return { admin, loading };
}
