/**
 * Public module exports for MediSense AI integration.
 * Allows reminder interfaces and host apps to reuse the exact same
 * Simulation module and 3D-style medical pictogram language.
 */
export { Simulation } from './components/simulation/Simulation';
export {
  TimingPictogram,
  MorningPictogram,
  AfternoonPictogram,
  NightPictogram,
  TabletPictogram,
  TabletBlisterPictogram,
  SingleTabletSvg,
  SyrupPictogram,
  TonicBottlePictogram,
  SyrupBottleAndCupPictogram,
  FoodPictogram,
  FoodPlateSvg,
  BeforeFoodPictogram,
  AfterFoodPictogram,
} from './components/pictograms';
export { AUDIO_MANIFEST } from './data/audioManifest';
export { useAudio } from './hooks/useAudio';
