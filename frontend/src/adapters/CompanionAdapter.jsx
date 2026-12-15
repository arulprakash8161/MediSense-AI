import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { audioManager } from '../services/audioManager.js';
import { AICompanion } from '../modules/companion/index.js';

/**
 * AI Voice Companion Integration Adapter.
 * Connects the imported Gemini + ElevenLabs AICompanion module to MediSense AI's
 * global language, patient context, shared audioManager, emergency route, and /home navigation.
 */
export function CompanionAdapter() {
  const navigate = useNavigate();
  const { language, patientProfile } = useApp();

  const handleBack = () => {
    audioManager.stopNonReminderAudio();
    navigate('/home');
  };

  const handleHome = () => {
    audioManager.stopNonReminderAudio();
    navigate('/home');
  };

  const handleEmergency = () => {
    audioManager.stopNonReminderAudio();
    navigate('/emergency');
  };

  return (
    <AICompanion
      language={language}
      patientContext={
        patientProfile?.name ? { patientName: patientProfile.name } : undefined
      }
      onBack={handleBack}
      onHome={handleHome}
      onEmergency={handleEmergency}
    />
  );
}
