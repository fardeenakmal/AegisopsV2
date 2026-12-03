import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Phone,
  LogIn,
  Wind,
  MapPin,
  Radio,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  RefreshCw
} from 'lucide-react';
import {
  fetchIndiaSachetAlerts,
  fetchIndiaAirQuality,
  fetchLiveWeather,
  lookupIndiaPincode
} from '../services/api';
import { ReportTrackerCard } from './ReportTrackerCard';

interface MinimalGuestDashboardProps {
  onOpenReportModal: () => void;
  onGoToLogin: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  audioMuted: boolean;
  setAudioMuted: (muted: boolean) => void;
}

const INDIA_CITIES = [
  { id: 'del', label: 'New Delhi', lat: 28.6139, lon: 77.209 },
  { id: 'mum', label: 'Mumbai', lat: 19.076, lon: 72.8777 },
  { id: 'blr', label: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  { id: 'chn', label: 'Chennai', lat: 13.0827, lon: 80.2707 },
  { id: 'bbs', label: 'Bhubaneswar', lat: 20.2961, lon: 85.8245 },
  { id: 'kol', label: 'Kolkata', lat: 22.5726, lon: 88.3639 }
];

const HELPLINES = [
  { num: '112', label: 'National Emergency' },
  { num: '108', label: 'Ambulance / EMS' },
  { num: '101', label: 'Fire & Rescue' },
  { num: '1078', label: 'NDMA Disaster Cell' },
  { num: '1070', label: 'State Relief (SDMA)' },
  { num: '1098', label: 'Child Helpline' }
];

export const MinimalGuestDashboard: React.FC<MinimalGuestDashboardProps> = ({
  onOpenReportModal,
  onGoToLogin,
  theme,
  onToggleTheme,
  audioMuted,
  setAudioMuted
}) => {
  const [selectedCity, setSelectedCity] = useState(INDIA_CITIES[0]);
  const [sachetAlerts, setSachetAlerts] = useState<any[]>([]);
  const [weather, setWeather] = useState<any>(null);
  const [aqi, setAqi] = useState<any>(null);
  const [loadingFeeds, setLoadingFeeds] = useState(true);

  const [pinInput, setPinInput] = useState('');
  const [pinData, setPinData] = useState<any>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  const loadIndiaInfo = async (city = selectedCity) => {
    setLoadingFeeds(true);
    try {
      const [sachetRes, weatherRes, aqiRes] = await Promise.all([
        fetchIndiaSachetAlerts().catch(() => ({ alerts: [] })),
        fetchLiveWeather(city.lat, city.lon).catch(() => null),
        fetchIndiaAirQuality(city.lat, city.lon).catch(() => null)
      ]);
      setSachetAlerts(sachetRes.alerts || []);
      setWeather(weatherRes);
      setAqi(aqiRes);
    } finally {
      setLoadingFeeds(false);
    }
  };

  useEffect(() => {
    loadIndiaInfo(selectedCity);
  }, [selectedCity]);

  const handlePinSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinData(null);
    if (!/^\d{6}$/.test(pinInput.trim())) {
      setPinError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    setPinLoading(true);
    try {
      const res = await lookupIndiaPincode(pinInput.trim());
      setPinData(res);
    } catch (err: any) {
      setPinError(err.message || 'PIN code not found.');
    } finally {
      setPinLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-app)', color: 'var(--text-primary)' }}>
      <div className="india-tricolor-strip" />

      {/* Minimal Header */}
      <header
        style={{
          padding: '10px 16px',
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <img
            src="/aegisops-logo.jpg"
            alt="AegisOps Bharat"
            style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'cover', border: '1px solid var(--border-default)', flexShrink: 0 }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span>AegisOps Bharat</span>
              <span className="badge badge-saffron" style={{ fontSize: 9.5 }}>PUBLIC QUICK ACCESS</span>
            </div>
            <div className="mobile-hide" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Emergency Reporting &amp; Live India Safety Information
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button onClick={() => setAudioMuted(!audioMuted)} className="btn-icon" aria-label="Toggle audio">
            {audioMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button onClick={onToggleTheme} className="btn-icon" aria-label="Toggle theme">
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            onClick={onGoToLogin}
            className="btn btn-primary"
            style={{ fontSize: 12, padding: '6px 12px', background: '#1e3a8a', borderColor: '#1e3a8a' }}
          >
            <LogIn size={13} />
            <span>Sign In</span>
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 1120, width: '100%', margin: '0 auto', padding: '14px 14px 36px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Primary Emergency Report Banner */}
        <div
          className="card"
          style={{
            padding: 16,
            borderLeft: '4px solid var(--tiranga-saffron-dark)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12
          }}
        >
          <div style={{ flex: '1 1 280px', minWidth: 0 }}>
            <h1 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              Need Urgent Disaster or Rescue Assistance?
            </h1>
            <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: '4px 0 0', lineHeight: 1.45 }}>
              Submit an emergency report directly to India&apos;s Disaster Response Grid with GPS location, multiple scene photos, and video evidence links — no login needed.
            </p>
          </div>

          <button
            onClick={onOpenReportModal}
            className="btn btn-saffron mobile-full-btn"
            style={{ padding: '10px 18px', fontSize: 13, fontWeight: 700, background: 'var(--tiranga-saffron-dark)', flexShrink: 0 }}
          >
            <AlertTriangle size={15} />
            <span>Report Emergency Incident</span>
          </button>
        </div>

        {/* Emergency Helplines + Detailed Report Tracker */}
        <div className="grid-responsive-2" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.15fr)', gap: 12, alignItems: 'start' }}>
          <div className="card" style={{ padding: 14, borderTop: '2px solid var(--tiranga-green)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-primary)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Phone size={13} color="var(--tiranga-green)" /> Official India Emergency Helplines
            </div>
            <div className="helplines-grid">
              {HELPLINES.map((h) => (
                <a
                  key={h.num}
                  href={`tel:${h.num}`}
                  style={{
                    padding: '9px 10px',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 6,
                    textDecoration: 'none',
                    color: 'inherit',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2
                  }}
                >
                  <span className="num-tabular font-mono" style={{ fontSize: 16, fontWeight: 700, color: 'var(--tiranga-saffron-dark)' }}>
                    {h.num}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{h.label}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-primary)' }}>
              Track Submitted Report Status
            </div>
            <ReportTrackerCard />
          </div>
        </div>

        {/* Live India Weather + Air Quality + PIN Lookup */}
        <div className="grid-responsive-2" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)', gap: 12, alignItems: 'start' }}>
          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Wind size={14} color="var(--accent-cyan)" />
                <span>Live India City Weather &amp; Air Quality (AQI)</span>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <select
                  value={selectedCity.id}
                  onChange={(e) => setSelectedCity(INDIA_CITIES.find((c) => c.id === e.target.value) || INDIA_CITIES[0])}
                  className="form-select"
                  style={{ fontSize: 11.5, height: 30, padding: '2px 8px' }}
                >
                  {INDIA_CITIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
                <button onClick={() => loadIndiaInfo(selectedCity)} className="btn-icon" title="Refresh live feeds">
                  <RefreshCw size={13} className={loadingFeeds ? 'spin-anim' : ''} />
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: 8 }}>
              <div style={{ background: 'var(--bg-surface)', padding: 10, borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>TEMPERATURE</div>
                <div className="num-tabular" style={{ fontSize: 17, fontWeight: 700, marginTop: 2 }}>
                  {weather?.temperatureCelsius != null ? `${weather.temperatureCelsius}°C` : '—'}
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>{weather?.weatherDescription || 'Unavailable'}</div>
              </div>
              <div style={{ background: 'var(--bg-surface)', padding: 10, borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>WIND / RAIN</div>
                <div className="num-tabular" style={{ fontSize: 15, fontWeight: 700, marginTop: 2, color: 'var(--accent-cyan)' }}>
                  {weather?.windSpeedKmh != null ? `${weather.windSpeedKmh} km/h` : '—'}
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                  Rain: {weather?.precipitationMmHr != null ? `${weather.precipitationMmHr} mm/h` : '—'}
                </div>
              </div>
              <div style={{ background: 'var(--bg-surface)', padding: 10, borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>AIR QUALITY (US AQI)</div>
                <div className="num-tabular" style={{ fontSize: 17, fontWeight: 700, marginTop: 2, color: (aqi?.usAqi || 0) > 150 ? 'var(--status-critical)' : 'var(--status-high)' }}>
                  {aqi?.usAqi != null ? Math.round(aqi.usAqi) : '—'}
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                  {aqi ? `${aqi.category} • PM2.5: ${aqi.pm25}` : 'Unavailable'}
                </div>
              </div>
            </div>
          </div>

          {/* India Post Official PIN Lookup */}
          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={14} color="var(--tiranga-saffron-dark)" />
              <span>India Post PIN Code &amp; District Lookup</span>
            </div>
            <form onSubmit={handlePinSearch} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <input
                type="text"
                maxLength={6}
                placeholder="6-digit Indian PIN (e.g. 110001)"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                className="form-input num-tabular"
                style={{ flex: '1 1 160px', fontSize: 12, minHeight: 38 }}
              />
              <button type="submit" disabled={pinLoading} className="btn btn-secondary" style={{ fontSize: 12, minHeight: 38 }}>
                {pinLoading ? 'Checking...' : 'Lookup'}
              </button>
            </form>
            {pinError && <div style={{ fontSize: 11.5, color: 'var(--status-critical)' }}>{pinError}</div>}
            {pinData && (
              <div style={{ padding: 10, background: 'var(--bg-surface)', borderRadius: 6, border: '1px solid var(--border-subtle)', fontSize: 11.5 }}>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                  {pinData.district}, {pinData.state}
                </div>
                <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                  Circle: {pinData.circle} • {pinData.postOffices?.length || 0} Post Offices listed
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live NDMA SACHET India Advisories */}
        <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Radio size={14} color="var(--tiranga-green)" />
              <span>Live NDMA SACHET Official Bulletins (Govt. of India)</span>
            </div>
            <span className="gh-counter">{sachetAlerts.length}</span>
          </div>

          {sachetAlerts.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '12px 0' }}>
              No active NDMA SACHET public bulletins returned at this time.
            </div>
          ) : (
            <div className="sachet-grid">
              {sachetAlerts.slice(0, 6).map((a, idx) => (
                <div key={a.identifier || idx} className="card" style={{ padding: 11, background: 'var(--bg-surface)', borderLeft: '3px solid var(--tiranga-green)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 }}>
                    <span className={`badge ${a.severity === 'CRITICAL' ? 'badge-critical' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                      {a.severity || a.urgency}
                    </span>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{a.source}</span>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{a.headline}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.4 }}>{a.description}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
