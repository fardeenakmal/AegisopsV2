import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, RefreshCw, Check, AlertCircle, Globe } from 'lucide-react';
import { transcribeVoiceAudio } from '../services/api';

export interface VoiceRecorderWidgetProps {
  onTranscriptionComplete: (data: {
    transcript: string;
    englishTranslation: string;
    detectedLanguage: string;
    audioBase64?: string;
    nlpTriage?: any;
  }) => void;
  latitude?: number;
  longitude?: number;
}

interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  bcp47: string;
}

const INDIAN_LANGUAGES: LanguageOption[] = [
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', bcp47: 'mr-IN' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-IN' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', bcp47: 'gu-IN' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', bcp47: 'ml-IN' },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', bcp47: 'or-IN' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', bcp47: 'pa-IN' },
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', bcp47: 'as-IN' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', bcp47: 'ur-IN' },
  { code: 'en', name: 'Indian English', nativeName: 'English (India)', bcp47: 'en-IN' }
];

export const VoiceRecorderWidget: React.FC<VoiceRecorderWidgetProps> = ({
  onTranscriptionComplete,
  latitude,
  longitude
}) => {
  const [selectedLanguage, setSelectedLanguage] = useState<string>('hi');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [livePreviewText, setLivePreviewText] = useState<string>('');
  const [transcript, setTranscript] = useState<string>('');
  const [englishTranslation, setEnglishTranslation] = useState<string>('');
  const [nlpTriage, setNlpTriage] = useState<any | null>(null);
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRecognitionRef = useRef<any | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg(null);
    setLivePreviewText('');
    setTranscript('');
    setEnglishTranslation('');
    setNlpTriage(null);
    setAudioUrl(null);
    setAudioBase64(null);
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const localUrl = URL.createObjectURL(audioBlob);
        setAudioUrl(localUrl);

        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Data = (reader.result as string).split(',')[1];
          setAudioBase64(base64Data);
          await processVoiceWithBhashini(base64Data);
        };

        stream.getTracks().forEach((track) => track.stop());
      };

      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          const langObj = INDIAN_LANGUAGES.find((l) => l.code === selectedLanguage);
          recognition.lang = langObj?.bcp47 || 'hi-IN';
          recognition.continuous = true;
          recognition.interimResults = true;

          recognition.onresult = (e: any) => {
            let interim = '';
            for (let i = e.resultIndex; i < e.results.length; ++i) {
              interim += e.results[i][0].transcript;
            }
            if (interim) setLivePreviewText(interim);
          };

          recognition.onerror = () => {};
          recognition.start();
          speechRecognitionRef.current = recognition;
        } catch {}
      }

      mediaRecorder.start(200);
      setIsRecording(true);
      setRecordingSeconds(0);

      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      setErrorMsg(`Microphone error: ${err.message || 'Permission denied'}`);
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {}
      speechRecognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    setIsRecording(false);
  };

  const processVoiceWithBhashini = async (b64: string) => {
    setIsTranscribing(true);
    try {
      const data = await transcribeVoiceAudio({
        audioBase64: b64,
        languageCode: selectedLanguage,
        text: livePreviewText.trim() || undefined,
        latitude,
        longitude
      });

      setTranscript(data.transcript || livePreviewText);
      setEnglishTranslation(data.englishTranslation || '');
      setNlpTriage(data.nlpTriage || null);
    } catch (err: any) {
      console.warn('Voice transcription fallback to live preview:', err);
      if (livePreviewText) {
        setTranscript(livePreviewText);
      } else {
        setErrorMsg('No speech transcript detected. Please check microphone input or type manually.');
      }
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleApplyToReport = () => {
    if (!transcript) return;
    onTranscriptionComplete({
      transcript,
      englishTranslation,
      detectedLanguage: selectedLanguage,
      audioBase64: audioBase64 || undefined,
      nlpTriage
    });
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="card" style={{ padding: 12, marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Mic size={15} color="var(--accent-cyan)" />
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
              Voice Transcription (Bhashini)
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              12 Indian languages supported
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Globe size={13} color="var(--text-muted)" />
          <select
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            disabled={isRecording || isTranscribing}
            className="form-select"
            style={{ padding: '3px 8px', fontSize: 11, width: 'auto', height: 28 }}
          >
            {INDIAN_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.name})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 10px',
          background: isRecording ? 'var(--status-critical-bg)' : 'var(--bg-surface)',
          border: `1px solid ${isRecording ? 'var(--status-critical-border)' : 'var(--border-subtle)'}`,
          borderRadius: 6,
          flexWrap: 'wrap',
          gap: 8
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {isRecording ? (
            <button type="button" onClick={stopRecording} className="btn btn-danger" style={{ padding: '5px 12px', fontSize: 11.5 }}>
              <Square size={12} fill="#ffffff" />
              <span>Stop</span>
            </button>
          ) : (
            <button type="button" onClick={startRecording} disabled={isTranscribing} className="btn btn-primary" style={{ padding: '5px 12px', fontSize: 11.5 }}>
              <Mic size={13} />
              <span>Record</span>
            </button>
          )}

          {isRecording && (
            <span className="num-tabular" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--status-critical)' }}>
              Recording ({formatSeconds(recordingSeconds)})
            </span>
          )}

          {isTranscribing && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--accent-cyan)', fontWeight: 500 }}>
              <RefreshCw size={12} className="spin-anim" />
              Transcribing...
            </span>
          )}
        </div>

        {audioUrl && !isRecording && <audio controls src={audioUrl} style={{ height: 28, maxWidth: 180 }} />}
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '7px 10px',
            background: 'var(--status-critical-bg)',
            border: '1px solid var(--status-critical-border)',
            borderRadius: 6,
            fontSize: 11.5,
            color: 'var(--status-critical)',
            marginTop: 8,
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }}
        >
          <AlertCircle size={13} />
          <span>{errorMsg}</span>
        </div>
      )}

      {(livePreviewText || transcript) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
          <div style={{ padding: '8px 10px', background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                Transcript ({selectedLanguage.toUpperCase()})
              </span>
              {transcript && (
                <span style={{ fontSize: 10.5, color: 'var(--status-success)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <Check size={11} /> Ready
                </span>
              )}
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-primary)', margin: 0, lineHeight: 1.45 }}>
              {transcript || livePreviewText}
            </p>
          </div>

          {englishTranslation && (
            <div style={{ padding: '8px 10px', background: 'var(--status-success-bg)', border: '1px solid var(--status-success-border)', borderRadius: 6 }}>
              <div style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', color: 'var(--status-success)', marginBottom: 3 }}>
                English Translation
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-primary)', margin: 0, lineHeight: 1.45 }}>{englishTranslation}</p>
            </div>
          )}

          {nlpTriage && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <span className="badge badge-info">Type: {nlpTriage.incidentType}</span>
              {nlpTriage.estimatedTrapped > 0 && <span className="badge badge-critical">{nlpTriage.estimatedTrapped} Trapped</span>}
              {nlpTriage.needs?.boats > 0 && <span className="badge badge-medium">{nlpTriage.needs.boats} Boats</span>}
              {nlpTriage.needs?.ambulances > 0 && <span className="badge badge-success">{nlpTriage.needs.ambulances} Ambulances</span>}
            </div>
          )}

          {transcript && (
            <button type="button" onClick={handleApplyToReport} className="btn btn-primary" style={{ padding: '7px 12px', fontSize: 12 }}>
              Use Voice Transcript
            </button>
          )}
        </div>
      )}
    </div>
  );
};
