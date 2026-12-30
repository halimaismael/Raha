import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, TOKEN_KEY } from '../services/api';

export interface DriverInfo {
  id: string; professionalCode: string | null; status: 'PENDING' | 'APPROVED' | 'SUSPENDED'; countryId: string;
  firstName: string; lastName: string; phone: string; email: string | null; photoUrl: string | null;
}
export interface DocInfo { id: string; kind: string; status: 'RECEIVED' | 'REVIEWING' | 'VALIDATED' | 'REJECTED'; rejectReason: string | null; uploadedAt: string }
export interface Application {
  id: string; reference: string; status: 'DRAFT' | 'SUBMITTED' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED'; step: number; program: 'DRIVE' | 'ELLES';
  birthDate: string | null; address: string | null; vehicleOption: string;
  vehicle: { type: 'TAXI' | 'VOITURE'; brand: string | null; model: string | null; year: number | null; plate: string | null; color: string | null; seats: number };
  acceptedTerms: boolean; submittedAt: string | null; rejectionReason: string | null;
  documents: DocInfo[]; requiredDocuments: string[];
  timeline: { key: string; label: string; state: 'DONE' | 'CURRENT' | 'PENDING'; at?: string | null; hint?: string }[];
  driver?: DriverInfo;
}

interface Ctx {
  loading: boolean;
  token: string | null;
  driver: DriverInfo | null;
  application: Application | null;
  setSession: (token: string, driver: DriverInfo, application: Application | null) => Promise<void>;
  setApplication: (a: Application) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthCtx = createContext<Ctx>(null as any);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [driver, setDriver] = useState<DriverInfo | null>(null);
  const [application, setApplication] = useState<Application | null>(null);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/drive/application');
      setApplication(data);
      if (data.driver) setDriver(data.driver);
    } catch (e: any) {
      if (e?.response?.status === 401) { await AsyncStorage.removeItem(TOKEN_KEY); setToken(null); setDriver(null); setApplication(null); }
    }
  }, []);

  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem(TOKEN_KEY);
      if (t) { setToken(t); await refresh(); }
      setLoading(false);
    })();
  }, [refresh]);

  const setSession = useCallback(async (t: string, d: DriverInfo, a: Application | null) => {
    await AsyncStorage.setItem(TOKEN_KEY, t);
    setToken(t); setDriver(d); setApplication(a);
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    setToken(null); setDriver(null); setApplication(null);
  }, []);

  return (
    <AuthCtx.Provider value={{ loading, token, driver, application, setSession, setApplication, refresh, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}
