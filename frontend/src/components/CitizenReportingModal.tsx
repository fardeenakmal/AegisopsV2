import React, { useState } from 'react';
import {
  X,
  Send,
  MapPin,
  Camera,
  Video,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Phone,
  User,
  Navigation,
  Search,
  Loader2,
  Mic
} from 'lucide-react';
import { submitCitizenReport, reverseGeocode, searchLocations } from '../services/api';
import { VoiceRecorderWidget } from './VoiceRecorderWidget';

interface CitizenReportingModalProps {
  currentUser?: any;
  onClose: () => void;
  onReportSubmitted: () => void;
}

export const CitizenReportingModal: React.FC<CitizenReportingModalProps> = ({
  currentUser,
  onClose,
  onReportSubmitted
}) => {
  const isLoggedUser = Boolean(currentUser && currentUser.username && currentUser.username !== 'guest_citizen');
  const [reporterName, setReporterName] = useState(isLoggedUser ? currentUser.fullName || '' : '');
  const [reporterContact, setReporterContact] = useState(isLoggedUser ? currentUser.phoneNumber || '' : '');
  const [rawText, setRawText] = useState('');
  const [englishTranslation, setEnglishTranslation] = useState('');
  const [detectedLanguage, setDetectedLanguage] = useState('en');
  const [voiceAudioBase64, setVoiceAudioBase64] = useState<string | undefined>(undefined);
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [reportedAddress, setReportedAddress] = useState('');
  const [latitude, setLatitude] = useState(22.0);
  const [longitude, setLongitude] = useState(78.9629);
  const [photoInputUrl, setPhotoInputUrl] = useState('');
  const [photoItems, setPhotoItems] = useState<{ src: string; name: string }[]>([]);
  const [videoInputUrl, setVideoInputUrl] = useState('');
  const [videoLinks, setVideoLinks] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeolocating, setIsGeolocating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<any>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by this browser.');
      return;
    }
    setIsGeolocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);
        try {
          const geo = await reverseGeocode(lat, lng);
          if (geo.displayName) setReportedAddress(geo.displayName);
        } catch (err) {
          console.error(err);
        } finally {
          setIsGeolocating(false);
        }
      },
      (err) => {
        console.warn('Geolocation notice:', err.message);
        setIsGeolocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleLocationSearch = async (query: string) => {
    setSearchQuery(query);
    if (!query || query.length < 3) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const results = await searchLocations(query);
      setSearchResults(results);
    } catch (err) {
      console.error(err);
    } finally {
      setSearching(false);
    }
  };

  const handleSelectSearchResult = (item: any) => {
    setReportedAddress(item.displayName);
    setLatitude(item.latitude);
    setLongitude(item.longitude);
    setSearchResults([]);
    setSearchQuery('');
  };

  const handleCoordsChange = async (lat: number, lng: number) => {
    setLatitude(lat);
    setLongitude(lng);
    try {
      const geo = await reverseGeocode(lat, lng);
      if (geo.displayName) setReportedAddress(geo.displayName);
    } catch {}
  };

  const handleVoiceTranscription = (data: {
    transcript: string;
    englishTranslation: string;
    detectedLanguage: string;
    audioBase64?: string;
    nlpTriage?: any;
  }) => {
    setRawText(data.transcript);
    setEnglishTranslation(data.englishTranslation);
    setDetectedLanguage(data.detectedLanguage);
    if (data.audioBase64) setVoiceAudioBase64(data.audioBase64);
  };

  const handlePhotoFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 6 - photoItems.length);
    const chosen = files.slice(0, remainingSlots);
    const newItems: { src: string; name: string }[] = [];

    for (const file of chosen) {
      if (file.size > 3 * 1024 * 1024) {
        showToast(`"${file.name}" exceeds 3 MB limit and was skipped.`);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      }).catch(() => '');

      if (dataUrl) {
        newItems.push({ src: dataUrl, name: file.name });
      }
    }

    if (newItems.length > 0) {
      setPhotoItems((prev) => [...prev, ...newItems]);
    }
    e.target.value = '';
  };

  const handleAddPhotoUrl = () => {
    const clean = photoInputUrl.trim();
    if (!clean) return;
    if (photoItems.length >= 6) {
      showToast('Maximum 6 photos can be attached per report.');
      return;
    }
    setPhotoItems((prev) => [...prev, { src: clean, name: 'Image URL' }]);
    setPhotoInputUrl('');
  };

  const handleAddVideoLink = () => {
    const clean = videoInputUrl.trim();
    if (!clean) return;
    if (videoLinks.length >= 4) {
      showToast('Maximum 4 video evidence links allowed.');
      return;
    }
    setVideoLinks((prev) => [...prev, clean]);
    setVideoInputUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;

    const finalPhotos = [...photoItems.map((p) => p.src)];
    if (photoInputUrl.trim() && finalPhotos.length < 6) {
      finalPhotos.push(photoInputUrl.trim());
    }
    const finalVideos = [...videoLinks];
    if (videoInputUrl.trim() && finalVideos.length < 4) {
      finalVideos.push(videoInputUrl.trim());
    }

    setIsSubmitting(true);
    try {
      const res = await submitCitizenReport({
        reporterName: reporterName || 'Citizen Reporter',
        reporterContact: reporterContact || '',
        rawText,
        normalizedText: englishTranslation || undefined,
        detectedLanguage,
        reportedAddress,
        latitude,
        longitude,
        mediaUrls: finalPhotos,
        videoUrls: finalVideos,
        submissionChannel: voiceAudioBase64 ? 'VOICE_PWA' : 'MOBILE_PWA',
        voiceAudioBase64
      });

      setSubmissionResult(res);
      onReportSubmitted();
    } catch (err: any) {
      showToast(`Submission notice: ${err.message || 'Error reaching emergency intake'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 560 }}>
        {toastMsg && (
          <div
            style={{
              padding: '8px 14px',
              background: 'var(--status-critical)',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span>{toastMsg}</span>
            <button onClick={() => setToastMsg(null)} className="btn-icon" style={{ color: '#fff', width: 22, height: 22 }}>
              <X size={14} />
            </button>
          </div>
        )}

        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={17} color="var(--status-critical)" />
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Report Emergency Incident
              </h3>
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                Direct intake to 112 &amp; State Disaster Management Grid
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon" aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {submissionResult ? (
            <div style={{ textAlign: 'center', padding: '16px 8px' }}>
              <CheckCircle2 size={36} color="var(--status-success)" style={{ margin: '0 auto 12px' }} />
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                Report Submitted
              </h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 12.5, maxWidth: 420, margin: '0 auto 18px', lineHeight: 1.5 }}>
                {submissionResult.message}
              </p>

              <div className="card" style={{ padding: 14, textAlign: 'left', marginBottom: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Tracking ID</span>
                  <span className="num-tabular font-mono" style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-cyan)' }}>
                    {submissionResult.trackingId}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Severity</span>
                  <span className={`badge ${submissionResult.incident?.severityLabel === 'CRITICAL' ? 'badge-critical' : 'badge-medium'}`}>
                    {submissionResult.incident?.severityLabel} ({submissionResult.incident?.severityScore}/100)
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>SLA Target</span>
                  <span className="num-tabular" style={{ fontSize: 12, fontWeight: 600 }}>
                    {submissionResult.incident?.slaTargetMinutes || 10} Minutes
                  </span>
                </div>
              </div>

              <button onClick={onClose} className="btn btn-primary" style={{ width: '100%', padding: '10px 16px' }}>
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {isLoggedUser && (
                <div
                  style={{
                    padding: '7px 10px',
                    background: 'var(--tiranga-green-bg)',
                    border: '1px solid var(--tiranga-green-border)',
                    borderRadius: 6,
                    fontSize: 11.5,
                    color: 'var(--text-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 6
                  }}
                >
                  <span>
                    Submitting as registered user: <b>{currentUser.fullName}</b> (@{currentUser.username})
                  </span>
                  {currentUser.email && (
                    <span className="font-mono" style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                      {currentUser.email}
                    </span>
                  )}
                </div>
              )}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 8 }}>
                  <label className="form-label" style={{ margin: 0 }}>
                    Situation Description *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowVoiceRecorder(!showVoiceRecorder)}
                    className="btn btn-secondary"
                    style={{
                      padding: '3px 8px',
                      fontSize: 11,
                      borderColor: showVoiceRecorder ? 'var(--accent-blue)' : undefined,
                      color: showVoiceRecorder ? 'var(--accent-blue)' : undefined
                    }}
                  >
                    <Mic size={12} />
                    <span>{showVoiceRecorder ? 'Hide Voice Input' : 'Voice Input (12 Languages)'}</span>
                  </button>
                </div>

                {showVoiceRecorder && (
                  <div style={{ marginBottom: 10 }}>
                    <VoiceRecorderWidget
                      onTranscriptionComplete={handleVoiceTranscription}
                      latitude={latitude}
                      longitude={longitude}
                    />
                  </div>
                )}

                <textarea
                  rows={4}
                  required
                  placeholder="Describe incident type, trapped persons, injuries, and urgent needs..."
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  className="form-input"
                  style={{ resize: 'vertical' }}
                />

                {englishTranslation && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '8px 10px',
                      background: 'var(--status-success-bg)',
                      border: '1px solid var(--status-success-border)',
                      borderRadius: 6,
                      fontSize: 11.5,
                      color: 'var(--text-primary)'
                    }}
                  >
                    <b>Translation ({detectedLanguage.toUpperCase()}):</b> {englishTranslation}
                  </div>
                )}
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 4, margin: 0 }}>
                    <MapPin size={12} color="var(--text-muted)" /> Location *
                  </label>
                  <button
                    type="button"
                    onClick={handleDetectGPS}
                    disabled={isGeolocating}
                    className="btn btn-secondary"
                    style={{ fontSize: 11, padding: '3px 8px' }}
                  >
                    <Navigation size={11} />
                    <span>{isGeolocating ? 'Detecting...' : 'Use GPS'}</span>
                  </button>
                </div>

                <div style={{ position: 'relative', marginBottom: 8 }}>
                  <input
                    type="text"
                    placeholder="Search landmark, street, city, or pin code..."
                    value={searchQuery}
                    onChange={(e) => handleLocationSearch(e.target.value)}
                    className="form-input"
                    style={{ paddingRight: 32 }}
                  />
                  <div style={{ position: 'absolute', right: 10, top: 9, color: 'var(--text-muted)' }}>
                    {searching ? <Loader2 size={13} className="spin-anim" /> : <Search size={13} />}
                  </div>

                  {searchResults.length > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        zIndex: 100,
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-default)',
                        borderRadius: 6,
                        boxShadow: 'var(--glass-shadow)',
                        marginTop: 4,
                        maxHeight: 180,
                        overflowY: 'auto'
                      }}
                    >
                      {searchResults.map((item, idx) => (
                        <div
                          key={idx}
                          onClick={() => handleSelectSearchResult(item)}
                          style={{
                            padding: '8px 12px',
                            borderBottom: '1px solid var(--border-subtle)',
                            cursor: 'pointer',
                            fontSize: 11.5,
                            color: 'var(--text-primary)'
                          }}
                        >
                          {item.displayName}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  required
                  placeholder="Street / Landmark Address"
                  value={reportedAddress}
                  onChange={(e) => setReportedAddress(e.target.value)}
                  className="form-input"
                />
              </div>

              <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="form-label">Latitude (°N)</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={latitude}
                    onChange={(e) => handleCoordsChange(parseFloat(e.target.value) || 0, longitude)}
                    className="form-input num-tabular"
                  />
                </div>
                <div>
                  <label className="form-label">Longitude (°E)</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={longitude}
                    onChange={(e) => handleCoordsChange(latitude, parseFloat(e.target.value) || 0)}
                    className="form-input num-tabular"
                  />
                </div>
              </div>

              <div className="grid-responsive-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <User size={11} color="var(--text-muted)" /> Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Reporter name"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Phone size={11} color="var(--text-muted)" /> Contact Phone
                  </label>
                  <input
                    type="text"
                    placeholder="+91-98201-XXXXX"
                    value={reporterContact}
                    onChange={(e) => setReporterContact(e.target.value)}
                    className="form-input num-tabular"
                  />
                </div>
              </div>

              {/* Multiple Photos Upload & URLs */}
              <div className="card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5, margin: 0 }}>
                    <Camera size={12} color="var(--accent-cyan)" /> Scene Photos ({photoItems.length}/6)
                  </label>
                  <label
                    className="btn btn-secondary"
                    style={{ fontSize: 11, padding: '3px 9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Plus size={12} /> Upload Photos
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotoFilesSelected}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="url"
                    placeholder="Or paste photo URL (https://...)"
                    value={photoInputUrl}
                    onChange={(e) => setPhotoInputUrl(e.target.value)}
                    className="form-input"
                    style={{ flex: 1, fontSize: 12 }}
                  />
                  <button
                    type="button"
                    onClick={handleAddPhotoUrl}
                    disabled={!photoInputUrl.trim()}
                    className="btn btn-secondary"
                    style={{ fontSize: 11, padding: '0 10px' }}
                  >
                    Add
                  </button>
                </div>

                {photoItems.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: 6 }}>
                    {photoItems.map((item, idx) => (
                      <div
                        key={idx}
                        style={{
                          position: 'relative',
                          borderRadius: 6,
                          overflow: 'hidden',
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-surface)',
                          aspectRatio: '1 / 1'
                        }}
                      >
                        <img
                          src={item.src}
                          alt={item.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                        <button
                          type="button"
                          onClick={() => setPhotoItems((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove photo ${idx + 1}`}
                          style={{
                            position: 'absolute',
                            top: 3,
                            right: 3,
                            width: 18,
                            height: 18,
                            borderRadius: 4,
                            background: 'rgba(15,23,42,0.8)',
                            color: '#fff',
                            border: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer'
                          }}
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Multiple Video Evidence Links */}
              <div className="card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5, margin: 0 }}>
                  <Video size={12} color="var(--tiranga-saffron)" /> Video Evidence Links ({videoLinks.length}/4)
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="url"
                    placeholder="Video URL (YouTube, Drive, MP4, CCTV clip link)..."
                    value={videoInputUrl}
                    onChange={(e) => setVideoInputUrl(e.target.value)}
                    className="form-input"
                    style={{ flex: 1, fontSize: 12 }}
                  />
                  <button
                    type="button"
                    onClick={handleAddVideoLink}
                    disabled={!videoInputUrl.trim()}
                    className="btn btn-secondary"
                    style={{ fontSize: 11, padding: '0 10px' }}
                  >
                    <Plus size={12} /> Add Video
                  </button>
                </div>
                {videoLinks.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {videoLinks.map((vUrl, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '5px 8px',
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 5,
                          fontSize: 11
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--accent-cyan)' }}>
                          {vUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => setVideoLinks((prev) => prev.filter((_, i) => i !== idx))}
                          className="btn-icon"
                          style={{ width: 20, height: 20, color: 'var(--status-critical)' }}
                          aria-label={`Remove video link ${idx + 1}`}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button type="submit" disabled={isSubmitting} className="btn btn-danger" style={{ padding: '10px 16px', fontSize: 13 }}>
                {isSubmitting ? (
                  <span>Submitting Report...</span>
                ) : (
                  <>
                    <Send size={14} /> Submit Emergency Report
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
