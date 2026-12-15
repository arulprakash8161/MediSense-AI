const TIMING_OPTIONS = [
  { id: 'morning', kind: 'timing', value: 'morning', ariaLabel: 'Morning sun rising' },
  { id: 'afternoon', kind: 'timing', value: 'afternoon', ariaLabel: 'Afternoon full sun' },
  { id: 'night', kind: 'timing', value: 'night', ariaLabel: 'Night crescent moon with stars' },
];

/**
 * First three lessons are identical for both Tablet and Tonic flows.
 */
export const COMMON_TIMING_LESSONS = [
  {
    id: 'lesson-morning',
    kind: 'multiple-choice',
    teachAudioKey: 'morning_teach',
    questionAudioKey: 'morning_question',
    promptVisual: { kind: 'timing', value: 'morning', ariaLabel: 'Morning rising sun pictogram' },
    options: TIMING_OPTIONS,
    correctOptionId: 'morning',
  },
  {
    id: 'lesson-afternoon',
    kind: 'multiple-choice',
    teachAudioKey: 'afternoon_teach',
    questionAudioKey: 'afternoon_question',
    promptVisual: { kind: 'timing', value: 'afternoon', ariaLabel: 'Afternoon full bright sun pictogram' },
    options: TIMING_OPTIONS,
    correctOptionId: 'afternoon',
  },
  {
    id: 'lesson-night',
    kind: 'multiple-choice',
    teachAudioKey: 'night_teach',
    questionAudioKey: 'night_question',
    promptVisual: { kind: 'timing', value: 'night', ariaLabel: 'Night crescent moon with stars pictogram' },
    options: TIMING_OPTIONS,
    correctOptionId: 'night',
  },
];

export const TABLET_LESSONS = [
  ...COMMON_TIMING_LESSONS,
  {
    id: 'tablet-after-food',
    kind: 'multiple-choice',
    teachAudioKey: 'tablet_after_food_teach',
    questionAudioKey: 'tablet_after_food_question',
    promptVisual: {
      kind: 'foodSequence',
      value: 'after',
      medicineType: 'tablet',
      ariaLabel: 'After food: food plate then tablet',
    },
    options: [
      {
        id: 'before',
        kind: 'foodSequence',
        value: 'before',
        medicineType: 'tablet',
        ariaLabel: 'Tablet then food plate',
      },
      {
        id: 'after',
        kind: 'foodSequence',
        value: 'after',
        medicineType: 'tablet',
        ariaLabel: 'Food plate then tablet',
      },
    ],
    correctOptionId: 'after',
  },
  {
    id: 'tablet-before-food',
    kind: 'multiple-choice',
    teachAudioKey: 'tablet_before_food_teach',
    questionAudioKey: 'tablet_before_food_question',
    promptVisual: {
      kind: 'foodSequence',
      value: 'before',
      medicineType: 'tablet',
      ariaLabel: 'Before food: tablet then food plate',
    },
    options: [
      {
        id: 'before',
        kind: 'foodSequence',
        value: 'before',
        medicineType: 'tablet',
        ariaLabel: 'Tablet then food plate',
      },
      {
        id: 'after',
        kind: 'foodSequence',
        value: 'after',
        medicineType: 'tablet',
        ariaLabel: 'Food plate then tablet',
      },
    ],
    correctOptionId: 'before',
  },
  {
    id: 'tablet-qty-1',
    kind: 'tablet-tray',
    targetCount: 1,
    introAudioKey: 'tablet_qty_intro',
    teachAudioKey: 'tablet_one_teach',
    questionAudioKey: 'tablet_one_activity',
    ariaLabel: 'Place one tablet on the medicine tray',
  },
  {
    id: 'tablet-qty-2',
    kind: 'tablet-tray',
    targetCount: 2,
    teachAudioKey: 'tablet_two_teach',
    questionAudioKey: 'tablet_two_activity',
    ariaLabel: 'Place two tablets on the medicine tray',
  },
  {
    id: 'tablet-qty-3',
    kind: 'tablet-tray',
    targetCount: 3,
    teachAudioKey: 'tablet_three_teach',
    questionAudioKey: 'tablet_three_activity',
    ariaLabel: 'Place three tablets on the medicine tray',
  },
];

export const SYRUP_LESSONS = [
  ...COMMON_TIMING_LESSONS,
  {
    id: 'syrup-after-food',
    kind: 'multiple-choice',
    teachAudioKey: 'syrup_after_food_teach',
    questionAudioKey: 'syrup_after_food_question',
    promptVisual: {
      kind: 'foodSequence',
      value: 'after',
      medicineType: 'syrup',
      ariaLabel: 'After food: food plate then tonic bottle',
    },
    options: [
      {
        id: 'before',
        kind: 'foodSequence',
        value: 'before',
        medicineType: 'syrup',
        ariaLabel: 'Tonic bottle then food plate',
      },
      {
        id: 'after',
        kind: 'foodSequence',
        value: 'after',
        medicineType: 'syrup',
        ariaLabel: 'Food plate then tonic bottle',
      },
    ],
    correctOptionId: 'after',
  },
  {
    id: 'syrup-before-food',
    kind: 'multiple-choice',
    teachAudioKey: 'syrup_before_food_teach',
    questionAudioKey: 'syrup_before_food_question',
    promptVisual: {
      kind: 'foodSequence',
      value: 'before',
      medicineType: 'syrup',
      ariaLabel: 'Before food: tonic bottle then food plate',
    },
    options: [
      {
        id: 'before',
        kind: 'foodSequence',
        value: 'before',
        medicineType: 'syrup',
        ariaLabel: 'Tonic bottle then food plate',
      },
      {
        id: 'after',
        kind: 'foodSequence',
        value: 'after',
        medicineType: 'syrup',
        ariaLabel: 'Food plate then tonic bottle',
      },
    ],
    correctOptionId: 'before',
  },
  {
    id: 'syrup-qty-5',
    kind: 'syrup-cup',
    targetMl: 5,
    maxMl: 15,
    stepMl: 5,
    introAudioKey: 'syrup_qty_intro',
    teachAudioKey: 'syrup_5ml_teach',
    questionAudioKey: 'syrup_fill_activity',
    ariaLabel: 'Fill measuring cup to 5 milliliter level',
  },
  {
    id: 'syrup-qty-10',
    kind: 'syrup-cup',
    targetMl: 10,
    maxMl: 15,
    stepMl: 5,
    teachAudioKey: 'syrup_10ml_teach',
    questionAudioKey: 'syrup_fill_activity',
    ariaLabel: 'Fill measuring cup to 10 milliliter level',
  },
  {
    id: 'syrup-qty-15',
    kind: 'syrup-cup',
    targetMl: 15,
    maxMl: 15,
    stepMl: 5,
    teachAudioKey: 'syrup_15ml_teach',
    questionAudioKey: 'syrup_fill_activity',
    ariaLabel: 'Fill measuring cup to 15 milliliter level',
  },
];
