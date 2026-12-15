/**
 * Centralized bilingual (Tamil + English) audio manifest.
 * Maps semantic audio keys to static MP3 paths under public/audio/{lang}/
 * and provides transcripts strictly for:
 *  1. Server-side ElevenLabs audio generation (scripts/generateAudio.js)
 *  2. Browser Web Speech API fallback when an MP3 is unavailable
 *
 * NOTE: Transcripts must NEVER be rendered visually in the patient UI.
 */
export const AUDIO_MANIFEST = {
  ta: {
    welcome: {
      src: '/audio/ta/welcome.mp3',
      text: 'வணக்கம்! மாத்திரை அல்லது திரவ மருந்து, எதைப் பற்றி கற்றுக்கொள்ள விரும்புகிறீர்கள்? அதற்கான படத்தைத் தொடுங்கள்.',
    },
    morning_teach: {
      src: '/audio/ta/morning_teach.mp3',
      text: 'இந்த மாதிரி மலைக்கு அருகில் சூரியன் உதிப்பது போல படம் இருந்தால், அது காலை நேரத்தைக் குறிக்கும்.',
    },
    morning_question: {
      src: '/audio/ta/morning_question.mp3',
      text: 'இப்போது கீழே இருக்கும் மூன்று படங்களில், காலை நேரத்தைக் குறிக்கும் படத்தைத் தொடுங்கள்.',
    },
    afternoon_teach: {
      src: '/audio/ta/afternoon_teach.mp3',
      text: 'இந்த மாதிரி சூரியன் முழுவதுமாக வானத்தில் பிரகாசமாகத் தெரிந்தால், அது மதிய நேரத்தைக் குறிக்கும்.',
    },
    afternoon_question: {
      src: '/audio/ta/afternoon_question.mp3',
      text: 'இப்போது கீழே இருக்கும் மூன்று படங்களில், மதிய நேரத்தைக் குறிக்கும் படத்தைத் தொடுங்கள்.',
    },
    night_teach: {
      src: '/audio/ta/night_teach.mp3',
      text: 'இந்த மாதிரி நிலவும் நட்சத்திரங்களும் இருக்கும் படம், இரவு நேரத்தைக் குறிக்கும்.',
    },
    night_question: {
      src: '/audio/ta/night_question.mp3',
      text: 'இப்போது கீழே இருக்கும் மூன்று படங்களில், இரவு நேரத்தைக் குறிக்கும் படத்தைத் தொடுங்கள்.',
    },
    tablet_after_food_teach: {
      src: '/audio/ta/tablet_after_food_teach.mp3',
      text: 'இந்த மாதிரி முதலில் சாப்பாடு படமும், அதற்குப் பிறகு மாத்திரை படமும் இருந்தால், சாப்பிட்ட பிறகு மாத்திரை எடுத்துக்கொள்ள வேண்டும் என்று அர்த்தம்.',
    },
    tablet_after_food_question: {
      src: '/audio/ta/tablet_after_food_question.mp3',
      text: 'இப்போது கீழே இருக்கும் இரண்டு படங்களில், சாப்பிட்ட பிறகு மாத்திரை எடுத்துக்கொள்வதைக் குறிக்கும் படத்தைத் தொடுங்கள்.',
    },
    tablet_before_food_teach: {
      src: '/audio/ta/tablet_before_food_teach.mp3',
      text: 'இந்த மாதிரி முதலில் மாத்திரை படமும், அதற்குப் பிறகு சாப்பாடு படமும் இருந்தால், சாப்பிடுவதற்கு முன்பு மாத்திரை எடுத்துக்கொள்ள வேண்டும் என்று அர்த்தம்.',
    },
    tablet_before_food_question: {
      src: '/audio/ta/tablet_before_food_question.mp3',
      text: 'இப்போது கீழே இருக்கும் இரண்டு படங்களில், சாப்பிடுவதற்கு முன்பு மாத்திரை எடுத்துக்கொள்வதைக் குறிக்கும் படத்தைத் தொடுங்கள்.',
    },
    tablet_qty_intro: {
      src: '/audio/ta/tablet_qty_intro.mp3',
      text: 'இப்போது மாத்திரைகளின் எண்ணிக்கையை எப்படித் தெரிந்துகொள்வது என்று கற்றுக்கொள்ளலாம். இது பயிற்சி மட்டுமே. உங்களுக்குக் கொடுக்கப்பட்ட மருந்து அளவைப் பின்பற்றுங்கள்.',
    },
    tablet_one_teach: {
      src: '/audio/ta/tablet_one_teach.mp3',
      text: 'இந்த மாதிரி ஒரே ஒரு மாத்திரை படம் இருந்தால், அது ஒரு மாத்திரையைக் குறிக்கும்.',
    },
    tablet_one_activity: {
      src: '/audio/ta/tablet_one_activity.mp3',
      text: 'இப்போது கீழே இருக்கும் மாத்திரை அட்டையிலிருந்து ஒரு மாத்திரையைத் தொட்டுத் தட்டில் வையுங்கள். பிறகு பச்சை நிற சரிக்குறியைத் தொடுங்கள்.',
    },
    tablet_two_teach: {
      src: '/audio/ta/tablet_two_teach.mp3',
      text: 'இந்த மாதிரி இரண்டு மாத்திரை படங்கள் இருந்தால், அது இரண்டு மாத்திரைகளைக் குறிக்கும்.',
    },
    tablet_two_activity: {
      src: '/audio/ta/tablet_two_activity.mp3',
      text: 'இப்போது கீழே இருக்கும் மாத்திரை அட்டையிலிருந்து இரண்டு மாத்திரைகளைத் தொட்டுத் தட்டில் வையுங்கள். பிறகு பச்சை நிற சரிக்குறியைத் தொடுங்கள்.',
    },
    tablet_three_teach: {
      src: '/audio/ta/tablet_three_teach.mp3',
      text: 'இந்த மாதிரி மூன்று மாத்திரை படங்கள் இருந்தால், அது மூன்று மாத்திரைகளைக் குறிக்கும்.',
    },
    tablet_three_activity: {
      src: '/audio/ta/tablet_three_activity.mp3',
      text: 'இப்போது கீழே இருக்கும் மாத்திரை அட்டையிலிருந்து மூன்று மாத்திரைகளைத் தொட்டுத் தட்டில் வையுங்கள். பிறகு பச்சை நிற சரிக்குறியைத் தொடுங்கள்.',
    },
    syrup_after_food_teach: {
      src: '/audio/ta/syrup_after_food_teach.mp3',
      text: 'இந்த மாதிரி முதலில் சாப்பாடு படமும், அதற்குப் பிறகு திரவ மருந்து பாட்டில் படமும் இருந்தால், சாப்பிட்ட பிறகு திரவ மருந்து எடுத்துக்கொள்ள வேண்டும் என்று அர்த்தம்.',
    },
    syrup_after_food_question: {
      src: '/audio/ta/syrup_after_food_question.mp3',
      text: 'இப்போது கீழே இருக்கும் இரண்டு படங்களில், சாப்பிட்ட பிறகு திரவ மருந்து எடுத்துக்கொள்வதைக் குறிக்கும் படத்தைத் தொடுங்கள்.',
    },
    syrup_before_food_teach: {
      src: '/audio/ta/syrup_before_food_teach.mp3',
      text: 'இந்த மாதிரி முதலில் திரவ மருந்து பாட்டில் படமும், அதற்குப் பிறகு சாப்பாடு படமும் இருந்தால், சாப்பிடுவதற்கு முன்பு திரவ மருந்து எடுத்துக்கொள்ள வேண்டும் என்று அர்த்தம்.',
    },
    syrup_before_food_question: {
      src: '/audio/ta/syrup_before_food_question.mp3',
      text: 'இப்போது கீழே இருக்கும் இரண்டு படங்களில், சாப்பிடுவதற்கு முன்பு திரவ மருந்து எடுத்துக்கொள்வதைக் குறிக்கும் படத்தைத் தொடுங்கள்.',
    },
    syrup_qty_intro: {
      src: '/audio/ta/syrup_qty_intro.mp3',
      text: 'இப்போது திரவ மருந்தின் அளவை எப்படித் தெரிந்துகொள்வது என்று கற்றுக்கொள்ளலாம். இது பயிற்சி மட்டுமே. உண்மையான மருந்தை உங்களுக்குக் கொடுக்கப்பட்ட அளவுப்படி, சரியான அளவுக் கோப்பையைப் பயன்படுத்தி எடுத்துக்கொள்ளுங்கள்.',
    },
    syrup_5ml_teach: {
      src: '/audio/ta/syrup_5ml_teach.mp3',
      text: 'இந்த மாதிரி அளவுக் கோப்பையில் இந்தக் கோடு வரை திரவ மருந்து இருந்தால், அது ஐந்து மில்லிலிட்டர் அளவைக் குறிக்கும்.',
    },
    syrup_10ml_teach: {
      src: '/audio/ta/syrup_10ml_teach.mp3',
      text: 'இந்த மாதிரி அளவுக் கோப்பையில் இந்தக் கோடு வரை திரவ மருந்து இருந்தால், அது பத்து மில்லிலிட்டர் அளவைக் குறிக்கும்.',
    },
    syrup_15ml_teach: {
      src: '/audio/ta/syrup_15ml_teach.mp3',
      text: 'இந்த மாதிரி அளவுக் கோப்பையில் இந்தக் கோடு வரை திரவ மருந்து இருந்தால், அது பதினைந்து மில்லிலிட்டர் அளவைக் குறிக்கும்.',
    },
    syrup_fill_activity: {
      src: '/audio/ta/syrup_fill_activity.mp3',
      text: 'இப்போது மருந்து பாட்டிலைத் தொட்டு, மேலே காட்டப்பட்டுள்ள அளவிற்கு நிரப்புங்கள். பிறகு பச்சை நிற சரிக்குறியைத் தொடுங்கள்.',
    },
    correct: {
      src: '/audio/ta/correct.mp3',
      text: 'சரியான பதில்! மிகவும் நல்லது.',
    },
    retry: {
      src: '/audio/ta/retry.mp3',
      text: 'தவறு. மீண்டும் முயற்சி செய்யுங்கள்.',
    },
    completed: {
      src: '/audio/ta/completed.mp3',
      text: 'மிகவும் நல்லது! நீங்கள் அனைத்துப் பயிற்சிகளையும் வெற்றிகரமாக முடித்துவிட்டீர்கள். இப்போது மருந்து நினைவூட்டலில் வரும் படங்களின் அர்த்தங்களை நீங்கள் கற்றுக்கொண்டீர்கள். மீண்டும் முகப்புப் பக்கத்திற்குச் செல்லலாம்.',
    },
  },

  en: {
    welcome: {
      src: '/audio/en/welcome.mp3',
      text: 'Hello! Would you like to learn about tablets or liquid medicine? Please touch the picture you want to learn.',
    },
    morning_teach: {
      src: '/audio/en/morning_teach.mp3',
      text: 'When you see a picture like this with the sun rising over the green hills, it means morning time.',
    },
    morning_question: {
      src: '/audio/en/morning_question.mp3',
      text: 'Now, from the three pictures below, please touch the picture that shows morning time.',
    },
    afternoon_teach: {
      src: '/audio/en/afternoon_teach.mp3',
      text: 'When you see the full bright sun shining high in the sky like this, it means afternoon time.',
    },
    afternoon_question: {
      src: '/audio/en/afternoon_question.mp3',
      text: 'Now, from the three pictures below, please touch the picture that shows afternoon time.',
    },
    night_teach: {
      src: '/audio/en/night_teach.mp3',
      text: 'When you see a crescent moon with stars like this, it means night time.',
    },
    night_question: {
      src: '/audio/en/night_question.mp3',
      text: 'Now, from the three pictures below, please touch the picture that shows night time.',
    },
    tablet_after_food_teach: {
      src: '/audio/en/tablet_after_food_teach.mp3',
      text: 'When you see the food plate first, followed by the tablet, it means you should take the tablet after eating food.',
    },
    tablet_after_food_question: {
      src: '/audio/en/tablet_after_food_question.mp3',
      text: 'Now, from the two pictures below, please touch the picture that means taking the tablet after food.',
    },
    tablet_before_food_teach: {
      src: '/audio/en/tablet_before_food_teach.mp3',
      text: 'When you see the tablet first, followed by the food plate, it means you should take the tablet before eating food.',
    },
    tablet_before_food_question: {
      src: '/audio/en/tablet_before_food_question.mp3',
      text: 'Now, from the two pictures below, please touch the picture that means taking the tablet before food.',
    },
    tablet_qty_intro: {
      src: '/audio/en/tablet_qty_intro.mp3',
      text: 'Now let us learn how to understand the number of tablets. This is only for practice. Always follow your prescribed medicine dose.',
    },
    tablet_one_teach: {
      src: '/audio/en/tablet_one_teach.mp3',
      text: 'When you see a single tablet picture like this, it means one tablet.',
    },
    tablet_one_activity: {
      src: '/audio/en/tablet_one_activity.mp3',
      text: 'Now touch one tablet from the blister pack below to place it on the tray, then touch the green tick button.',
    },
    tablet_two_teach: {
      src: '/audio/en/tablet_two_teach.mp3',
      text: 'When you see two tablet pictures like this, it means two tablets.',
    },
    tablet_two_activity: {
      src: '/audio/en/tablet_two_activity.mp3',
      text: 'Now touch two tablets from the blister pack below to place them on the tray, then touch the green tick button.',
    },
    tablet_three_teach: {
      src: '/audio/en/tablet_three_teach.mp3',
      text: 'When you see three tablet pictures like this, it means three tablets.',
    },
    tablet_three_activity: {
      src: '/audio/en/tablet_three_activity.mp3',
      text: 'Now touch three tablets from the blister pack below to place them on the tray, then touch the green tick button.',
    },
    syrup_after_food_teach: {
      src: '/audio/en/syrup_after_food_teach.mp3',
      text: 'When you see the food plate first, followed by the liquid medicine bottle, it means you should take the liquid medicine after eating food.',
    },
    syrup_after_food_question: {
      src: '/audio/en/syrup_after_food_question.mp3',
      text: 'Now, from the two pictures below, please touch the picture that means taking liquid medicine after food.',
    },
    syrup_before_food_teach: {
      src: '/audio/en/syrup_before_food_teach.mp3',
      text: 'When you see the liquid medicine bottle first, followed by the food plate, it means you should take the liquid medicine before eating food.',
    },
    syrup_before_food_question: {
      src: '/audio/en/syrup_before_food_question.mp3',
      text: 'Now, from the two pictures below, please touch the picture that means taking liquid medicine before food.',
    },
    syrup_qty_intro: {
      src: '/audio/en/syrup_qty_intro.mp3',
      text: 'Now let us learn how to read liquid medicine measurements. This is only for practice. Always use a proper measuring cup and follow your prescribed dose.',
    },
    syrup_5ml_teach: {
      src: '/audio/en/syrup_5ml_teach.mp3',
      text: 'When the liquid reaches this first mark on the measuring cup, it means five milliliters.',
    },
    syrup_10ml_teach: {
      src: '/audio/en/syrup_10ml_teach.mp3',
      text: 'When the liquid reaches this middle mark on the measuring cup, it means ten milliliters.',
    },
    syrup_15ml_teach: {
      src: '/audio/en/syrup_15ml_teach.mp3',
      text: 'When the liquid reaches this top mark on the measuring cup, it means fifteen milliliters.',
    },
    syrup_fill_activity: {
      src: '/audio/en/syrup_fill_activity.mp3',
      text: 'Now touch the medicine bottle to fill the cup to the level shown above, then touch the green tick button.',
    },
    correct: {
      src: '/audio/en/correct.mp3',
      text: 'Correct answer! Very good.',
    },
    retry: {
      src: '/audio/en/retry.mp3',
      text: 'That is not right. Please try again.',
    },
    completed: {
      src: '/audio/en/completed.mp3',
      text: 'Very good! You have completed all the practice lessons. Now you know the meaning of the pictures in your medicine reminders. Returning to the home screen.',
    },
  },
};
