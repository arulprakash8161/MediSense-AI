/**
 * Spoken-only messages for Tamil ('ta') and English ('en').
 * Never rendered as visible text in the patient-facing UI.
 */

export const VOICE_MESSAGES = {
  ta: {
    greeting:
      'வணக்கம்! எப்படி இருக்கீங்க? உங்களோட பேச நான் இங்கே இருக்கேன். என்ன வேணும்னாலும் என்கிட்ட பேசலாம்.',
    unrecognized:
      'நீங்க சொன்னது சரியா கேட்கல. இன்னொரு முறை சொல்ல முடியுமா?',
    offline:
      'இணைய இணைப்பில் சிக்கல் இருக்கு. கொஞ்ச நேரம் கழிச்சு மீண்டும் முயற்சி செய்யலாம்.',
    micDenied:
      'உங்க குரலைக் கேட்க மைக்ரோஃபோன் அனுமதி தேவை. தயவுசெய்து அனுமதி கொடுத்து மீண்டும் முயற்சி பண்ணுங்க.',
    farewell:
      'சரி, மீண்டும் பேசலாம். உங்களை நல்லா பார்த்துக்கோங்க!',
    genericError:
      'சிறிய சிக்கல் ஏற்பட்டுள்ளது. மீண்டும் முயற்சி செய்யலாம்.',
  },
  en: {
    greeting:
      "Hello! How are you today? I'm here to keep you company. We can talk about anything you'd like.",
    unrecognized:
      "I didn't quite catch that. Could you please say it again?",
    offline:
      "There seems to be an internet connection issue. Let's try again in a little while.",
    micDenied:
      'I need microphone permission to hear you. Please allow access and tap retry.',
    farewell:
      'Alright, let us talk again soon. Take good care of yourself!',
    genericError:
      'Something went wrong. Please tap to try again.',
  },
};

export function getVoiceMessages(language) {
  return language === 'ta' ? VOICE_MESSAGES.ta : VOICE_MESSAGES.en;
}
