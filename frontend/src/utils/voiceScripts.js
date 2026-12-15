/**
 * Bilingual voice guidance scripts (English & Tamil).
 * Used strictly for spoken audio instructions & ARIA labels — never rendered as visible patient text.
 */

export const voiceScripts = {
  languagePreview: {
    en: 'English language selected. All medication guidance will be spoken in English.',
    ta: 'தமிழ் மொழி தேர்ந்தெடுக்கப்பட்டது. அனைத்து மருந்து வழிகாட்டுதல்களும் தமிழில் பேசப்படும்.',
  },
  homeWelcome: {
    en: 'Welcome to MediSense. Tap green for camera, purple for medicine learning, blue for voice friend, or red for emergency help.',
    ta: 'மெடிசென்ஸ் செயலியில் வரவேற்கிறோம். கேமராவிற்கு பச்சை, பயிற்சிக்கு ஊதா, குரல் நண்பருக்கு நீலம், அவசர உதவிக்கு சிவப்பு அழுத்தவும்.',
  },
  emergencyOpen: {
    en: 'Emergency help screen. Tap top for caregiver, middle for family, or bottom for ambulance.',
    ta: 'அவசர உதவி திரை. பராமரிப்பாளருக்கு மேலே, குடும்பத்திற்கு நடுவில், ஆம்புலன்ஸுக்கு கீழே அழுத்தவும்.',
  },
  emergencyUnavailable: {
    en: 'This contact number is not set yet. Please ask your caregiver to add it in settings.',
    ta: 'இந்த தொலைபேசி எண் இன்னும் சேர்க்கப்படவில்லை. அமைப்புகளில் சேர்க்கவும்.',
  },
  historyOpen: {
    en: 'Medication history. Tap any medicine card to hear its status.',
    ta: 'மருந்து வரலாறு. விவரங்களை கேட்க எந்த மருந்து அட்டையையும் தொடவும்.',
  },
  historyConfirmed: {
    en: 'Dose confirmed as taken.',
    ta: 'இந்த மருந்து எடுத்துக்கொள்ளப்பட்டதாக உறுதி செய்யப்பட்டது.',
  },
  historyPending: {
    en: 'Upcoming or waiting dose.',
    ta: 'வரவிருக்கும் அல்லது காத்திருக்கும் மருந்து வேளை.',
  },
  historyUnconfirmed: {
    en: 'This dose has not been confirmed yet.',
    ta: 'இந்த மருந்து வேளை இன்னும் உறுதி செய்யப்படவில்லை.',
  },
  settingsOpen: {
    en: 'Settings screen. Tap speaker to adjust voice, or ask a caregiver to update numbers.',
    ta: 'அமைப்புகள் திரை. ஒலியை மாற்ற ஒலிபெருக்கியை தொடவும்.',
  },
  profileOpen: {
    en: 'Your profile screen.',
    ta: 'உங்கள் சுயவிவர திரை.',
  },
  reminderUnsupported: {
    en: 'This medicine has special instructions. Please tap help or ask your caregiver or pharmacist.',
    ta: 'இந்த மருந்திற்கு சிறப்பு வழிமுறைகள் உள்ளன. உதவிக்கு பராமரிப்பாளர் அல்லது மருந்தாளரை அணுகவும்.',
  },
  reminderRetry: {
    en: 'Could not save confirmation. Please tap the green check again.',
    ta: 'உறுதிப்படுத்த முடியவில்லை. தயவுசெய்து மீண்டும் பச்சை குறியை தொடவும்.',
  },
};

export function buildReminderVoiceText(reminder, language = 'en') {
  if (!reminder) return '';
  const lang = language === 'ta' ? 'ta' : 'en';

  const isTabletOrTonic =
    reminder.medicine_type === 'tablet' || reminder.medicine_type === 'tonic';
  if (!isTabletOrTonic) {
    return voiceScripts.reminderUnsupported[lang];
  }

  const timeMap = {
    en: { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' },
    ta: { morning: 'காலை', afternoon: 'மதியம்', night: 'இரவு' },
  };
  const foodMap = {
    en: {
      before_food: 'before food',
      after_food: 'after food',
      with_food: 'with food',
    },
    ta: {
      before_food: 'சாப்பாட்டிற்கு முன்',
      after_food: 'சாப்பாட்டிற்குப் பிறகு',
      with_food: 'சாப்பாட்டுடன்',
    },
  };

  const timeWord = timeMap[lang][reminder.time_category] || '';
  const foodWord = reminder.food_instruction
    ? foodMap[lang][reminder.food_instruction] || ''
    : '';
  const qty = reminder.dosage_quantity ? `${reminder.dosage_quantity}` : '';
  const unit = reminder.dosage_unit || '';

  if (lang === 'ta') {
    return `${timeWord} மருந்து நேரம். ${reminder.medicine_name || ''}. ${qty} ${unit} ${foodWord}. எடுத்த பிறகு பச்சை டிக் அழுத்தவும்.`;
  }
  return `${timeWord} medicine time. ${reminder.medicine_name || ''}. Take ${qty} ${unit} ${foodWord}. Tap the green check mark after taking it.`;
}
