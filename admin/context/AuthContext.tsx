'use client';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../lib/api';
import { connectAgencySocket } from '../lib/socket';
import { CountryInfo, DEFAULT_COUNTRY } from '../lib/country';

interface Admin { id: string; name: string; email: string; role: string }
interface Agency { id: string; name: string; status: string; type?: 'AGENCE' | 'PARTICULIER'; countryId?: string; city?: string }

interface AuthContextValue {
  admin: Admin | null;
  agency: Agency | null;
  country: CountryInfo;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [agency, setAgency] = useState<Agency | null>(null);
  const [country, setCountry] = useState<CountryInfo>(DEFAULT_COUNTRY);
  const [loading, setLoading] = useState(true);

  // Configuration du pays de l'agence (devise, fuseau, indicatif, documents).
  async function loadCountry(countryId?: string) {
    try {
      const { data } = await api.get(`/countries/${countryId || 'KM'}`);
      localStorage.setItem('cm_country', JSON.stringify(data));
      setCountry(data);
    } catch {
      /* on garde la valeur en cache ou celle par défaut */
    }
  }

  useEffect(() => {
    const storedAdmin = localStorage.getItem('cm_admin');
    const storedAgency = localStorage.getItem('cm_agency');
    const storedCountry = localStorage.getItem('cm_country');
    if (storedCountry) setCountry(JSON.parse(storedCountry));
    if (storedAdmin) setAdmin(JSON.parse(storedAdmin));
    if (storedAgency) {
      const parsedAgency = JSON.parse(storedAgency);
      setAgency(parsedAgency);
      connectAgencySocket(parsedAgency.id);
      loadCountry(parsedAgency.countryId);
    }
    setLoading(false);
  }, []);

  async function login(email: string, password: string) {
    const { data } = await api.post('/auth/agencies/login', { email, password });
    localStorage.setItem('cm_admin_token', data.token);
    localStorage.setItem('cm_admin', JSON.stringify(data.admin));
    localStorage.setItem('cm_agency', JSON.stringify(data.agency));
    setAdmin(data.admin);
    setAgency(data.agency);
    connectAgencySocket(data.agency.id);
    if (data.country) {
      localStorage.setItem('cm_country', JSON.stringify(data.country));
      setCountry(data.country);
    } else {
      await loadCountry(data.agency.countryId);
    }
  }

  function logout() {
    localStorage.removeItem('cm_admin_token');
    localStorage.removeItem('cm_admin');
    localStorage.removeItem('cm_agency');
    localStorage.removeItem('cm_country');
    setAdmin(null);
    setAgency(null);
  }

  return (
    <AuthContext.Provider value={{ admin, agency, country, loading, login, logout }}>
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
