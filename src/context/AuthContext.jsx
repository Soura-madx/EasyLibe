import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [library, setLibrary] = useState(null);
  const [branches, setBranches] = useState([]);
  const [activeBranchId, setActiveBranchId] = useState(() => localStorage.getItem('active_branch_id') || '');
  const [loading, setLoading] = useState(true);

  const hydrate = useCallback(async () => {
    const token = localStorage.getItem('tenant_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const data = await api('/auth/me');
      setUser(data.user);
      setLibrary(data.library);
      setBranches(data.branches || []);
      if (data.branches?.length) {
        const saved = localStorage.getItem('active_branch_id');
        const valid = data.branches.find((b) => b._id === saved);
        const chosen = valid ? valid._id : data.branches[0]._id;
        setActiveBranchId(chosen);
        localStorage.setItem('active_branch_id', chosen);
      }
    } catch {
      localStorage.removeItem('tenant_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const selectBranch = (id) => {
    setActiveBranchId(id);
    localStorage.setItem('active_branch_id', id);
  };

  const logout = () => {
    localStorage.removeItem('tenant_token');
    localStorage.removeItem('active_branch_id');
    setUser(null);
    setLibrary(null);
    setBranches([]);
  };

  const can = (perm) => {
    if (perm === 'can_renew_fee') return user?.role === 'owner';
    return Boolean(user?.role === 'owner' || user?.is_full_access || user?.permissions?.[perm]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        library,
        setLibrary,
        branches,
        setBranches,
        activeBranchId,
        selectBranch,
        loading,
        hydrate,
        logout,
        can,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
