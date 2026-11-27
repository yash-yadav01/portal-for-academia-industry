import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  signInWithGoogle,
  signInGuestAnonymously,
  signInAsGuestPersona,
  logOutUser,
  subscribeToAuthChanges,
} from '../services/firebaseAuth';
import { getUserProfile, createUserProfile } from '../services/firestoreService';
import { ROLES } from '../constants';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [needsRoleSelection, setNeedsRoleSelection] = useState(false);

  // Sync profile & role whenever authenticated user changes
  const syncUserProfile = async (rawUser) => {
    if (!rawUser) {
      setCurrentUser(null);
      setUserRole(null);
      setNeedsRoleSelection(false);
      setLoading(false);
      return;
    }

    try {
      // If persona already specifies role
      if (rawUser.role) {
        setCurrentUser(rawUser);
        setUserRole(rawUser.role);
        setNeedsRoleSelection(false);
        setLoading(false);
        return;
      }

      // Check Firestore profile
      const profile = await getUserProfile(rawUser.uid);
      if (profile && profile.role) {
        setCurrentUser({ ...rawUser, ...profile });
        setUserRole(profile.role);
        setNeedsRoleSelection(false);
      } else {
        // New user without role
        setCurrentUser(rawUser);
        setUserRole(null);
        setNeedsRoleSelection(true);
      }
    } catch (error) {
      console.error('[AuthContext] Error syncing profile:', error);
      setCurrentUser(rawUser);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((user) => {
      syncUserProfile(user);
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  // Google Login
  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      const user = await signInWithGoogle();
      await syncUserProfile(user);
      return user;
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  // Autonomous / Guest Login (Anonymous Firebase Auth)
  const loginAsGuest = async (role = ROLES.STUDENT) => {
    setLoading(true);
    try {
      const guest = await signInGuestAnonymously(role);
      await syncUserProfile(guest);
      return guest;
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  // Fast Persona Switcher (For demo/evaluators)
  const switchPersona = async (role) => {
    setLoading(true);
    try {
      const persona = await signInAsGuestPersona(role);
      await syncUserProfile(persona);
      return persona;
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  // Assign Role to New User
  const assignRole = async (role) => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const profileData = {
        uid: currentUser.uid,
        name: currentUser.name || currentUser.displayName || 'Anonymous User',
        email: currentUser.email || '',
        photoURL: currentUser.photoURL || '',
        role: role,
        createdAt: new Date().toISOString(),
      };
      await createUserProfile(profileData);
      setCurrentUser({ ...currentUser, ...profileData });
      setUserRole(role);
      setNeedsRoleSelection(false);
    } catch (error) {
      console.error('[AuthContext] Failed to assign role:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const logout = async () => {
    setLoading(true);
    try {
      await logOutUser();
      setCurrentUser(null);
      setUserRole(null);
      setNeedsRoleSelection(false);
    } finally {
      setLoading(false);
    }
  };

  const value = {
    currentUser,
    userRole,
    loading,
    needsRoleSelection,
    loginWithGoogle,
    loginAsGuest,
    switchPersona,
    assignRole,
    logout,
    isAuthenticated: Boolean(currentUser),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
