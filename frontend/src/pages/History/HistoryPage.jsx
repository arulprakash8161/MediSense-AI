import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { reminderService } from '../../services/reminderService.js';
import { audioManager } from '../../services/audioManager.js';
import { useVoiceInstruction } from '../../hooks/useVoiceInstruction.js';
import { voiceScripts } from '../../utils/voiceScripts.js';
import { PatientShell } from '../../components/PatientShell.jsx';
import {
  FoodTimingPictogram,
  StatusBadgePictogram,
  TimeOfDayPictogram,
} from '../../components/Pictograms.jsx';
import { RefreshCw } from 'lucide-react';

export function HistoryPage() {
  const { currentPatientId, language, activeReminder } = useApp();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useVoiceInstruction({
    channel: 'ui',
    language,
    text: voiceScripts.historyOpen[language] || voiceScripts.historyOpen.en,
    enabled: !activeReminder,
  });

  const loadHistory = async () => {
    if (!currentPatientId) return;
    setLoading(true);
    try {
      const items = await reminderService.getHistory(currentPatientId);
      setHistory(items);
    } catch (err) {
      console.error('Failed to load medication history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [currentPatientId]);

  const speakHistoryItem = (item) => {
    audioManager.unlock();
    const lang = language === 'ta' ? 'ta' : 'en';
    let statusSpeech = voiceScripts.historyPending[lang];
    if (item.confirmation_status === 'confirmed') {
      statusSpeech = voiceScripts.historyConfirmed[lang];
    } else if (item.confirmation_status === 'unconfirmed') {
      statusSpeech = voiceScripts.historyUnconfirmed[lang];
    }

    const timeLabels = {
      en: { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' },
      ta: { morning: 'காலை', afternoon: 'மதியம்', night: 'இரவு' },
    };
    const timeText = timeLabels[lang][item.time_category] || '';
    const fullText = `${timeText}. ${item.medicine_name || ''}. ${statusSpeech}`;
    audioManager.playVoice({ channel: 'ui', language: lang, text: fullText });
  };

  return (
    <PatientShell showBack theme="lavender">
      <div className="space-y-3 py-2">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <RefreshCw className="w-12 h-12 text-purple-700 animate-spin" aria-label="Loading" />
          </div>
        ) : (
          history.map((item) => {
            const borderTone =
              item.confirmation_status === 'confirmed'
                ? 'border-emerald-400 bg-white/95 shadow-[0_10px_24px_rgba(16,185,129,0.14)]'
                : item.confirmation_status === 'unconfirmed'
                  ? 'border-amber-400 bg-white/95 shadow-[0_10px_24px_rgba(245,158,11,0.14)]'
                  : 'border-purple-200 bg-white/95 shadow-[0_10px_24px_rgba(91,33,182,0.1)]';

            return (
              <button
                key={item.dose_id}
                type="button"
                onClick={() => speakHistoryItem(item)}
                aria-label={`${item.time_category} ${item.medicine_name} ${item.confirmation_status}`}
                className={`w-full rounded-[28px] border-2 p-3.5 flex items-center justify-between gap-3 transition active:scale-[0.98] ${borderTone}`}
              >
                {/* Actual Medicine Packaging Photograph */}
                <div className="w-20 h-16 rounded-2xl bg-purple-50 border border-purple-100 overflow-hidden shrink-0 flex items-center justify-center p-1">
                  <img
                    src={item.medicine_packaging_image_url || '/images/med-tablet-pack.svg'}
                    alt=""
                    className="w-full h-full object-contain"
                  />
                </div>

                {/* Time of day & food timing pictograms */}
                <div className="flex items-center gap-2">
                  <TimeOfDayPictogram category={item.time_category} className="w-12 h-12" />
                  <FoodTimingPictogram instruction={item.food_instruction} className="w-12 h-12" />
                </div>

                {/* Distinct Shape + Color Status Badge */}
                <div className="shrink-0">
                  <StatusBadgePictogram status={item.confirmation_status} className="w-12 h-12" />
                </div>
              </button>
            );
          })
        )}
      </div>
    </PatientShell>
  );
}
