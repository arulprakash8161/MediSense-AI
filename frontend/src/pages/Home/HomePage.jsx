import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.jsx';
import { useVoiceInstruction } from '../../hooks/useVoiceInstruction.js';
import { audioManager } from '../../services/audioManager.js';
import { voiceScripts } from '../../utils/voiceScripts.js';
import { PatientShell } from '../../components/PatientShell.jsx';
import cameraCardImg from '../../assets/home/card-camera.jpg';
import simulationCardImg from '../../assets/home/card-simulation.jpg';
import companionCardImg from '../../assets/home/card-companion.jpg';
import emergencyCardImg from '../../assets/home/card-emergency.jpg';

export function HomePage() {
  const navigate = useNavigate();
  const { language, activeReminder } = useApp();

  useVoiceInstruction({
    channel: 'ui',
    language,
    text: voiceScripts.homeWelcome[language] || voiceScripts.homeWelcome.en,
    enabled: !activeReminder,
  });

  const handleCardSelect = (path) => {
    audioManager.unlock();
    audioManager.stopNonReminderAudio();
    audioManager.playTone('confirm');
    navigate(path);
  };

  const cards = [
    {
      key: 'camera',
      path: '/prescription',
      image: cameraCardImg,
      ariaLabel:
        language === 'ta'
          ? 'மருந்து சீட்டு கேமரா'
          : 'Prescription Camera',
    },
    {
      key: 'simulation',
      path: '/simulation',
      image: simulationCardImg,
      ariaLabel:
        language === 'ta'
          ? 'மருந்து பயிற்சி விளையாட்டு'
          : 'Medication Learning Simulation',
    },
    {
      key: 'companion',
      path: '/companion',
      image: companionCardImg,
      ariaLabel:
        language === 'ta'
          ? 'AI குரல் நண்பர்'
          : 'AI Voice Companion',
    },
    {
      key: 'emergency',
      path: '/emergency',
      image: emergencyCardImg,
      ariaLabel:
        language === 'ta'
          ? 'அவசர உதவி அழைப்பு'
          : 'Emergency Calling',
    },
  ];

  return (
    <PatientShell theme="lavender">
      {/* 2x2 Feature Card Grid — Strictly Zero-Text */}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-6 w-full my-auto py-2">
        {cards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => handleCardSelect(card.path)}
            aria-label={card.ariaLabel}
            className="group relative w-full aspect-[11/8] rounded-[22px] sm:rounded-[30px] overflow-hidden shadow-[0_14px_32px_rgba(91,33,182,0.16)] hover:shadow-[0_18px_38px_rgba(91,33,182,0.25)] hover:scale-[1.015] active:scale-[0.98] transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-purple-400/50"
          >
            <img
              src={card.image}
              alt=""
              draggable={false}
              className="w-full h-full object-cover select-none"
            />
          </button>
        ))}
      </div>
    </PatientShell>
  );
}
