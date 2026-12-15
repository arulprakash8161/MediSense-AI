import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService.js';
import { mapLanguageToCode, patientService } from '../services/patientService.js';
import { reminderService } from '../services/reminderService.js';
import { audioManager } from '../services/audioManager.js';
import { apiConfig } from '../services/apiClient.js';
import { supabase } from '../lib/supabase.js';

const AppContext = createContext(null);

const SESSION_KEY = 'medisense_session';
const LANG_KEY = 'medisense_language';

function readInitialSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readInitialLanguage(session) {
  if (session?.user?.preferred_language) {
    return mapLanguageToCode(session.user.preferred_language);
  }
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored === 'ta' || stored === 'en') return stored;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function AppProvider({ children }) {
  const initialSession = readInitialSession();

  const [session, setSession] = useState(initialSession);
  const [language, setLanguageState] = useState(() => readInitialLanguage(initialSession));
  const [patientProfile, setPatientProfile] = useState(
    initialSession?.user?.role === 'patient'
      ? {
          ...initialSession.user,
          preferred_language: mapLanguageToCode(initialSession.user.preferred_language),
        }
      : null
  );
  const [contacts, setContacts] = useState(null);
  const [reminderQueue, setReminderQueue] = useState([]);
  const [confirmingDoseId, setConfirmingDoseId] = useState(null);
  const [reminderError, setReminderError] = useState(null);
  const [audioState, setAudioState] = useState({
    isPlaying: false,
    channel: null,
    audioBlocked: false,
    enabled: true,
  });

  const user = session?.user || null;
  const role = user?.role || null;
  const currentPatientId = role === 'patient' ? user.id : null;

  useEffect(() => {
    return audioManager.subscribe(setAudioState);
  }, []);

  const refreshReminders = useCallback(async (patientId) => {
    if (!patientId) return;
    try {
      const reminders = await reminderService.getPendingReminders(patientId);
      setReminderQueue(reminders);
    } catch (err) {
      console.error('Failed to refresh active reminders:', err);
    }
  }, []);

  const refreshPatientData = useCallback(async (patientId) => {
    if (!patientId) return;
    try {
      const [profile, patientContacts, reminders] = await Promise.all([
        patientService.getProfile(patientId),
        patientService.getContacts(patientId),
        reminderService.getPendingReminders(patientId),
      ]);
      setPatientProfile(profile);
      setContacts(patientContacts);
      setReminderQueue(reminders);

      const persistedLang = mapLanguageToCode(profile?.preferred_language);
      setLanguageState(persistedLang);
      try {
        localStorage.setItem(LANG_KEY, persistedLang);
        const rawSession = localStorage.getItem(SESSION_KEY);
        if (rawSession) {
          const parsedSession = JSON.parse(rawSession);
          parsedSession.user = { ...parsedSession.user, ...profile };
          localStorage.setItem(SESSION_KEY, JSON.stringify(parsedSession));
          setSession(parsedSession);
        }
      } catch {
        // Ignore storage errors
      }

      audioManager.setPreferences({
        enabled: profile?.audio_enabled ?? true,
        rate: profile?.voice_speed ?? 0.9,
      });
    } catch (err) {
      if (err?.status === 401) {
        localStorage.removeItem(SESSION_KEY);
        setSession(null);
        setPatientProfile(null);
        setContacts(null);
        setReminderQueue([]);
      }
      console.error('Failed to load patient context:', err);
    }
  }, []);

  useEffect(() => {
    if (currentPatientId) {
      refreshPatientData(currentPatientId);
    } else {
      setPatientProfile(null);
      setContacts(null);
      setReminderQueue([]);
    }
  }, [currentPatientId, refreshPatientData]);

  // Supabase Realtime subscription for due medication doses and patient profile updates
  useEffect(() => {
    if (!supabase || !currentPatientId) return undefined;

    const channel = supabase
      .channel(`medisense-patient-${currentPatientId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'medication_doses',
          filter: `patient_id=eq.${currentPatientId}`,
        },
        () => {
          refreshReminders(currentPatientId);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'patients',
          filter: `id=eq.${currentPatientId}`,
        },
        () => {
          refreshPatientData(currentPatientId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentPatientId, refreshReminders, refreshPatientData]);

  // Reconnect / window focus refresh for missed reminders while backgrounded
  useEffect(() => {
    if (!currentPatientId) return undefined;
    const handleOnlineOrFocus = () => {
      refreshReminders(currentPatientId);
    };
    window.addEventListener('online', handleOnlineOrFocus);
    window.addEventListener('focus', handleOnlineOrFocus);
    return () => {
      window.removeEventListener('online', handleOnlineOrFocus);
      window.removeEventListener('focus', handleOnlineOrFocus);
    };
  }, [currentPatientId, refreshReminders]);

  // Fast sync fallback while an active reminder popup is on screen (e.g., 25s / 50s demo steps)
  useEffect(() => {
    if (!currentPatientId || reminderQueue.length === 0) return undefined;
    const pollId = setInterval(() => {
      refreshReminders(currentPatientId);
    }, 4000);
    return () => clearInterval(pollId);
  }, [currentPatientId, reminderQueue.length, refreshReminders]);

  const setLanguage = useCallback(
    async (nextLang) => {
      const normalized = mapLanguageToCode(nextLang);
      audioManager.stopAll();

      if (currentPatientId) {
        const updated = await patientService.updatePreferences(currentPatientId, {
          preferred_language: normalized,
        });
        const confirmedLang = mapLanguageToCode(updated?.preferred_language);
        setPatientProfile(updated);
        setLanguageState(confirmedLang);
        setReminderQueue((prev) =>
          prev.map((item) => ({ ...item, preferred_language: confirmedLang }))
        );
        try {
          localStorage.setItem(LANG_KEY, confirmedLang);
          const rawSession = localStorage.getItem(SESSION_KEY);
          if (rawSession) {
            const parsedSession = JSON.parse(rawSession);
            parsedSession.user = { ...parsedSession.user, ...updated };
            localStorage.setItem(SESSION_KEY, JSON.stringify(parsedSession));
            setSession(parsedSession);
          }
        } catch {
          // Ignore storage errors
        }
        return confirmedLang;
      }

      setLanguageState(normalized);
      try {
        localStorage.setItem(LANG_KEY, normalized);
      } catch {
        // Ignore storage errors
      }
      return normalized;
    },
    [currentPatientId]
  );

  const login = useCallback(async (credentials) => {
    const res = await authService.login(credentials);
    const normalizedUser = res.user
      ? {
          ...res.user,
          preferred_language: mapLanguageToCode(res.user.preferred_language),
        }
      : null;
    const stored = { ...res, user: normalizedUser };
    localStorage.setItem(SESSION_KEY, JSON.stringify(stored));
    setSession(stored);
    if (normalizedUser?.preferred_language) {
      setLanguageState(normalizedUser.preferred_language);
      localStorage.setItem(LANG_KEY, normalizedUser.preferred_language);
    }
    return stored;
  }, []);

  const registerPatient = useCallback(async (payload) => {
    const res = await authService.registerPatient(payload);
    const normalizedUser = res.user
      ? {
          ...res.user,
          preferred_language: mapLanguageToCode(res.user.preferred_language),
        }
      : null;
    const stored = { ...res, user: normalizedUser };
    localStorage.setItem(SESSION_KEY, JSON.stringify(stored));
    setSession(stored);
    if (normalizedUser?.preferred_language) {
      setLanguageState(normalizedUser.preferred_language);
      localStorage.setItem(LANG_KEY, normalizedUser.preferred_language);
    }
    return stored;
  }, []);

  const registerPharmacist = useCallback(async (payload) => {
    const res = await authService.registerPharmacist(payload);
    localStorage.setItem(SESSION_KEY, JSON.stringify(res));
    setSession(res);
    return res;
  }, []);

  const logout = useCallback(() => {
    audioManager.stopAll();
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LANG_KEY);
    setSession(null);
    setPatientProfile(null);
    setContacts(null);
    setReminderQueue([]);
    setLanguageState('en');
  }, []);

  const updatePreferences = useCallback(
    async (updates) => {
      if (!currentPatientId) return null;
      const updated = await patientService.updatePreferences(currentPatientId, updates);
      setPatientProfile(updated);
      if (updates.preferred_language) {
        const confirmedLang = mapLanguageToCode(updated.preferred_language);
        setLanguageState(confirmedLang);
        localStorage.setItem(LANG_KEY, confirmedLang);
        setReminderQueue((prev) =>
          prev.map((item) => ({ ...item, preferred_language: confirmedLang }))
        );
      }
      if (updates.audio_enabled !== undefined || updates.voice_speed !== undefined) {
        audioManager.setPreferences({
          enabled: updated.audio_enabled,
          rate: updated.voice_speed,
        });
      }
      const updatedContacts = await patientService.getContacts(currentPatientId);
      setContacts(updatedContacts);
      return updated;
    },
    [currentPatientId]
  );

  const confirmDose = useCallback(
    async (doseId) => {
      if (!currentPatientId) throw new Error('Patient session required.');
      setConfirmingDoseId(doseId);
      setReminderError(null);
      try {
        const result = await reminderService.confirmDose(currentPatientId, doseId);
        audioManager.stopAll();
        audioManager.playTone('confirm');
        setReminderQueue((prev) => prev.filter((item) => item.dose_id !== doseId));
        return result;
      } catch (err) {
        setReminderError(err.message || 'Confirmation failed');
        audioManager.playTone('warning');
        throw err;
      } finally {
        setConfirmingDoseId(null);
      }
    },
    [currentPatientId]
  );

  const triggerDevSchedulerAction = useCallback(
    async (action, mealSlot = 'morning') => {
      if (!currentPatientId) return null;
      setReminderError(null);
      const res = await reminderService.devTrigger(currentPatientId, action, mealSlot);
      await refreshReminders(currentPatientId);
      return res;
    },
    [currentPatientId, refreshReminders]
  );

  const activeReminder = reminderQueue.length > 0 ? reminderQueue[0] : null;

  useEffect(() => {
    audioManager.setReminderActive(Boolean(activeReminder));
  }, [activeReminder]);

  const value = {
    user,
    role,
    isAuthenticated: Boolean(user),
    currentPatientId,
    patientProfile,
    language,
    setLanguage,
    contacts,
    reminderQueue,
    activeReminder,
    confirmingDoseId,
    reminderError,
    setReminderError,
    audioState,
    authMode: 'supabase',
    dataMode: apiConfig.dataMode,
    login,
    registerPatient,
    registerPharmacist,
    logout,
    updatePreferences,
    refreshPatientData,
    refreshReminders,
    confirmDose,
    triggerDevSchedulerAction,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
