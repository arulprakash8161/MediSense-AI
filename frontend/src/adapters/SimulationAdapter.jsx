import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { audioManager } from '../services/audioManager.js';
import { Simulation } from '../modules/simulation/index.js';

/**
 * Simulation Integration Adapter.
 * Connects the imported Medication Learning Simulation module directly to
 * MediSense AI's global language preference, shared audioManager, and React Router.
 */
export function SimulationAdapter() {
  const navigate = useNavigate();
  const { language } = useApp();

  const handleBack = () => {
    audioManager.stopNonReminderAudio();
    navigate('/home');
  };

  const handleHome = () => {
    audioManager.stopNonReminderAudio();
    navigate('/home');
  };

  const handleComplete = () => {
    audioManager.stopNonReminderAudio();
    navigate('/home');
  };

  return (
    <Simulation
      language={language}
      onBack={handleBack}
      onHome={handleHome}
      onComplete={handleComplete}
    />
  );
}
