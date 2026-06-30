import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const AdminDataContext = createContext(null);

export function AdminDataProvider({ children }) {
  const [trainees, setTrainees] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (params = {}) => {
    setLoading(true);
    try {
      const query = new URLSearchParams(params).toString();
      const [tr, gr] = await Promise.all([
        api(`/api/admin/trainees${query ? `?${query}` : ''}`),
        api('/api/admin/groups')
      ]);
      setTrainees(tr.trainees);
      setGroups(gr.groups);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const value = useMemo(() => ({
    trainees,
    groups,
    loading,
    error,
    load,
    groupOptions: [{ value: '', label: 'Без группы' }, ...groups.map(g => ({ value: g.id, label: g.name, meta: `${g.membersCount || 0} чел.` }))],
    traineeOptions: [{ value: '', label: 'Выберите практиканта' }, ...trainees.map(t => ({ value: t.id, label: t.fullName, meta: `${t.expTotal}/300 EXP` }))]
  }), [trainees, groups, loading, error, load]);

  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>;
}

export function useAdminData() {
  const ctx = useContext(AdminDataContext);
  if (!ctx) throw new Error('useAdminData must be used within AdminDataProvider');
  return ctx;
}
