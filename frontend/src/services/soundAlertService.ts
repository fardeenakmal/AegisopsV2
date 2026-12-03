/**
 * Multi-tier & Hazard-specific Web Audio API sound alert engine for AegisOps Disaster Response Platform.
 * Supports selectable critical siren profiles, EAS attention dual-tone, seismic staccato,
 * cyclone Doppler sweep, flood warning ping, tactical dispatch chirp, and all-clear triad.
 */

export type EmergencySoundProfile =
  | 'SIREN_NDMA'
  | 'EAS_DUAL_TONE'
  | 'CYCLONE_SWEEP'
  | 'SEISMIC_PULSE'
  | 'FLOOD_CHIME'
  | 'DISPATCH_PING'
  | 'ALL_CLEAR';

export interface SoundProfileMeta {
  id: EmergencySoundProfile;
  label: string;
  description: string;
}

export const SOUND_PROFILES: SoundProfileMeta[] = [
  { id: 'SIREN_NDMA', label: 'NDMA Civil Siren', description: 'Dual-oscillator 880/660Hz warble' },
  { id: 'EAS_DUAL_TONE', label: 'EAS Broadcast Tone', description: 'Authentic 853Hz + 960Hz attention tone' },
  { id: 'CYCLONE_SWEEP', label: 'Cyclone Doppler Sweep', description: 'Slow sweeping air-raid siren' },
  { id: 'SEISMIC_PULSE', label: 'Seismic Tremor Pulse', description: 'Low-frequency rapid staccato burst' },
  { id: 'FLOOD_CHIME', label: 'Hydrological Radar Ping', description: 'Rising 3-step flood alert ping' },
  { id: 'DISPATCH_PING', label: 'Tactical Unit Dispatch', description: 'Clear high radio squelch chime' },
  { id: 'ALL_CLEAR', label: 'All-Clear Resolution', description: 'Harmonic ascending major triad' }
];

export interface AudioPreferences {
  isMuted: boolean;
  volume: number; // 0.0 to 1.0
  criticalProfile: EmergencySoundProfile;
}

const PREF_KEY = 'aegisops_audio_preferences';

class SoundAlertService {
  private audioCtx: AudioContext | null = null;
  private preferences: AudioPreferences;

  constructor() {
    this.preferences = this.loadPreferences();
  }

  private loadPreferences(): AudioPreferences {
    try {
      const saved = localStorage.getItem(PREF_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          isMuted: Boolean(parsed.isMuted),
          volume: typeof parsed.volume === 'number' ? parsed.volume : 0.65,
          criticalProfile: parsed.criticalProfile || 'SIREN_NDMA'
        };
      }
    } catch {}
    return { isMuted: false, volume: 0.65, criticalProfile: 'SIREN_NDMA' };
  }

  private savePreferences() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(this.preferences));
    } catch {}
  }

  public getPreferences(): AudioPreferences {
    return { ...this.preferences };
  }

  public setMuted(muted: boolean) {
    this.preferences.isMuted = muted;
    this.savePreferences();
  }

  public setVolume(volume: number) {
    this.preferences.volume = Math.max(0.0, Math.min(1.0, volume));
    this.savePreferences();
  }

  public setCriticalProfile(profile: EmergencySoundProfile) {
    this.preferences.criticalProfile = profile;
    this.savePreferences();
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtxClass) {
        this.audioCtx = new AudioCtxClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public playAlertChime(severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | string = 'MEDIUM') {
    if (this.preferences.isMuted || this.preferences.volume <= 0.01) return;

    const ctx = this.getAudioContext();
    if (!ctx) return;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.preferences.volume * 0.28, ctx.currentTime);
    masterGain.connect(ctx.destination);

    switch (severity.toUpperCase()) {
      case 'CRITICAL':
      case 'EXTREME':
        this.playProfileInternal(this.preferences.criticalProfile || 'SIREN_NDMA', ctx, masterGain);
        break;
      case 'HIGH':
      case 'SEVERE':
        this.playHighWarning(ctx, masterGain);
        break;
      case 'MEDIUM':
      case 'MODERATE':
        this.playMediumPing(ctx, masterGain);
        break;
      default:
        this.playLowChirp(ctx, masterGain);
        break;
    }
  }

  public playHazardAlert(hazardOrEventType: string, severity: string = 'HIGH') {
    if (this.preferences.isMuted || this.preferences.volume <= 0.01) return;
    const upper = (hazardOrEventType || '').toUpperCase();

    if (upper.includes('DISPATCH') || upper.includes('ASSIGNED')) {
      this.playAlarmProfile('DISPATCH_PING');
      return;
    }
    if (upper.includes('RESOLVED') || upper.includes('ALL_CLEAR')) {
      this.playAlarmProfile('ALL_CLEAR');
      return;
    }
    if (severity.toUpperCase() === 'CRITICAL' || severity.toUpperCase() === 'EXTREME') {
      if (upper.includes('EARTHQUAKE') || upper.includes('SEISMIC')) {
        this.playAlarmProfile('SEISMIC_PULSE');
      } else if (upper.includes('CYCLONE') || upper.includes('STORM')) {
        this.playAlarmProfile('CYCLONE_SWEEP');
      } else {
        this.playAlarmProfile(this.preferences.criticalProfile || 'SIREN_NDMA');
      }
      return;
    }
    if (upper.includes('FLOOD') || upper.includes('INUNDATION')) {
      this.playAlarmProfile('FLOOD_CHIME');
      return;
    }
    if (upper.includes('EARTHQUAKE') || upper.includes('SEISMIC')) {
      this.playAlarmProfile('SEISMIC_PULSE');
      return;
    }
    this.playAlertChime(severity);
  }

  public playAlarmProfile(profile: EmergencySoundProfile) {
    if (this.preferences.isMuted || this.preferences.volume <= 0.01) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.preferences.volume * 0.28, ctx.currentTime);
    masterGain.connect(ctx.destination);

    this.playProfileInternal(profile, ctx, masterGain);
  }

  private playProfileInternal(profile: EmergencySoundProfile, ctx: AudioContext, destination: AudioNode) {
    switch (profile) {
      case 'SIREN_NDMA':
        this.playCriticalSiren(ctx, destination);
        break;
      case 'EAS_DUAL_TONE':
        this.playEasDualTone(ctx, destination);
        break;
      case 'CYCLONE_SWEEP':
        this.playCycloneSweep(ctx, destination);
        break;
      case 'SEISMIC_PULSE':
        this.playSeismicPulse(ctx, destination);
        break;
      case 'FLOOD_CHIME':
        this.playFloodChime(ctx, destination);
        break;
      case 'DISPATCH_PING':
        this.playDispatchPing(ctx, destination);
        break;
      case 'ALL_CLEAR':
        this.playAllClearChime(ctx, destination);
        break;
    }
  }

  // Dual-oscillator high/mid warble siren
  private playCriticalSiren(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';

    [0, 0.2, 0.4, 0.6].forEach((offset, idx) => {
      const f = idx % 2 === 0 ? 880 : 660;
      osc1.frequency.setValueAtTime(f, now + offset);
      osc2.frequency.setValueAtTime(f * 0.5, now + offset);
    });

    gain.gain.setValueAtTime(0.9, now);
    gain.gain.setValueAtTime(0.9, now + 0.68);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.85);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.85);
    osc2.stop(now + 0.85);
  }

  // Authentic dual-frequency Emergency Alert System attention signal (853Hz + 960Hz)
  private playEasDualTone(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const gain = ctx.createGain();

    oscA.type = 'sine';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(853, now);
    oscB.frequency.setValueAtTime(960, now);

    gain.gain.setValueAtTime(0.85, now);
    gain.gain.setValueAtTime(0.85, now + 0.85);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 1.0);

    oscA.connect(gain);
    oscB.connect(gain);
    gain.connect(destination);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 1.0);
    oscB.stop(now + 1.0);
  }

  // Sweeping coastal cyclone air-raid siren
  private playCycloneSweep(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.55);
    osc.frequency.exponentialRampToValueAtTime(320, now + 1.1);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.linearRampToValueAtTime(0.85, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 1.15);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 1.15);
  }

  // Rapid low-frequency seismic tremor pulse burst
  private playSeismicPulse(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    [0, 0.16, 0.32, 0.52].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(220, now + offset);
      osc.frequency.exponentialRampToValueAtTime(440, now + offset + 0.11);
      gain.gain.setValueAtTime(0.75, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.01, now + offset + 0.13);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    });
  }

  // 3-step rising flood radar chime
  private playFloodChime(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const notes = [480, 640, 880];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.7, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + 0.22);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(start);
      osc.stop(start + 0.22);
    });
  }

  // Two-tone tactical radio dispatch confirm ping
  private playDispatchPing(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, now); // C6
    osc.frequency.setValueAtTime(1318.5, now + 0.1); // E6

    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.32);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  // Ascending all-clear triad
  private playAllClearChime(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.55, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + 0.35);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  }

  // HIGH: Double chime (587Hz -> 880Hz)
  private playHighWarning(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(880.0, now + 0.15);

    gain.gain.setValueAtTime(0.8, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(now);
    osc.stop(now + 0.45);
  }

  // MEDIUM: Single notification ping (523.25Hz C5)
  private playMediumPing(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);

    gain.gain.setValueAtTime(0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  // LOW: Subtle chirp (440Hz)
  private playLowChirp(ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440.0, now);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(now);
    osc.stop(now + 0.2);
  }
}

export const soundAlertService = new SoundAlertService();
