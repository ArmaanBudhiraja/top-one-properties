'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  AuthUserProfile,
  getCurrentUser,
  logoutSession,
} from '@/lib/api/auth';
import {
  listSavedPropertyIds,
  saveProperty,
  unsaveProperty,
} from '@/lib/api/dashboard';
import { AuthGateModal } from './AuthGateModal';

interface AuthContextValue {
  user: AuthUserProfile | null;
  isLoading: boolean;
  savedPropertyIds: Set<string>;
  isPropertySaved: (propertyId: string) => boolean;
  toggleSavedProperty: (propertyId: string, redirectPath: string) => Promise<boolean>;
  refreshSavedProperties: () => Promise<void>;
  refreshUser: () => Promise<AuthUserProfile | null>;
  setAuthenticatedUser: (user: AuthUserProfile | null) => void;
  logout: () => Promise<void>;
  requireAuth: (actionLabel: string, redirectPath: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [savedPropertyIds, setSavedPropertyIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [gateState, setGateState] = useState<{
    open: boolean;
    actionLabel: string;
    redirectPath: string;
  }>({
    open: false,
    actionLabel: '',
    redirectPath: '/',
  });

  const refreshSavedProperties = useCallback(async () => {
    try {
      const res = await listSavedPropertyIds();
      setSavedPropertyIds(new Set(res.propertyIds));
    } catch {
      // Preserve existing state on transient error
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await getCurrentUser();
      setUser(profile);
      return profile;
    } catch {
      setUser(null);
      setSavedPropertyIds(new Set());
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (user) {
      refreshSavedProperties();
    } else {
      setSavedPropertyIds(new Set());
    }
  }, [user, refreshSavedProperties]);

  const logout = useCallback(async () => {
    try {
      await logoutSession();
    } finally {
      setUser(null);
      setSavedPropertyIds(new Set());
      router.refresh();
    }
  }, [router]);

  const requireAuth = useCallback(
    (actionLabel: string, redirectPath: string) => {
      if (user) {
        return true;
      }
      setGateState({
        open: true,
        actionLabel,
        redirectPath,
      });
      return false;
    },
    [user],
  );

  const isPropertySaved = useCallback(
    (propertyId: string) => savedPropertyIds.has(propertyId),
    [savedPropertyIds],
  );

  const toggleSavedProperty = useCallback(
    async (propertyId: string, redirectPath: string) => {
      if (!requireAuth('save properties to your favourites', redirectPath)) {
        return false;
      }

      const currentlySaved = savedPropertyIds.has(propertyId);
      setSavedPropertyIds((prev) => {
        const next = new Set(prev);
        if (currentlySaved) {
          next.delete(propertyId);
        } else {
          next.add(propertyId);
        }
        return next;
      });

      try {
        if (currentlySaved) {
          await unsaveProperty(propertyId);
          return false;
        } else {
          await saveProperty(propertyId);
          return true;
        }
      } catch {
        // Revert optimistic update on failure
        setSavedPropertyIds((prev) => {
          const next = new Set(prev);
          if (currentlySaved) {
            next.add(propertyId);
          } else {
            next.delete(propertyId);
          }
          return next;
        });
        return currentlySaved;
      }
    },
    [requireAuth, savedPropertyIds],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        savedPropertyIds,
        isPropertySaved,
        toggleSavedProperty,
        refreshSavedProperties,
        refreshUser,
        setAuthenticatedUser: setUser,
        logout,
        requireAuth,
      }}
    >
      {children}
      <AuthGateModal
        open={gateState.open}
        actionLabel={gateState.actionLabel}
        redirectPath={gateState.redirectPath}
        onOpenChange={(open) => setGateState((prev) => ({ ...prev, open }))}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

