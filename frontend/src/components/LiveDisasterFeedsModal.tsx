import React, { useState, useEffect } from 'react';
import { Radio, RefreshCw, Search, X, ExternalLink } from 'lucide-react';
import {
  fetchEarthquakes,
  fetchNasaEonetEvents,
  fetchGdacsAlerts,
  fetchLiveWeather,
  fetchIndiaSachetAlerts,
  fetchIndiaAirQuality
} from '../services/api';
import { NaturalEvent, GdacsAlert, SeismicEvent } from '../types';

interface LiveDisasterFeedsModalProps {
  onClose: () => void;
  activeZone?: string;
}

const ZONE_TELEMETRY_COORDS: Record<string, { label: string; lat: number; lon: number }> = {
  'zone-ndma-in': { label: 'New Delhi (National Grid)', lat: 28.6139, lon: 77.209 },
  'zone-mh-mum': { label: 'Mumbai Metro', lat: 19.076, lon: 72.8777 },
  'zone-dl-ncr': { label: 'Delhi NCR', lat: 28.6139, lon: 77.209 },
  'zone-ka-blr': { label: 'Bengaluru Urban', lat: 12.9716, lon: 77.5946 },
  'zone-tn-chn': { label: 'Chennai Metro', lat: 13.0827, lon: 80.2707 },
  'zone-od-bbs': { label: 'Bhubaneswar / Odisha Coast', lat: 20.2961, lon: 85.8245 },
  'zone-wb-kol': { label: 'Kolkata Metro', lat: 22.5726, lon: 88.3639 }
};

export const LiveDisasterFeedsModal: React.FC<LiveDisasterFeedsModalProps> = ({
  onClose,
  activeZone = 'zone-ndma-in'
}) => {
  const zoneTarget = ZONE_TELEMETRY_COORDS[activeZone] || ZONE_TELEMETRY_COORDS['zone-ndma-in'];
  const [activeTab, setActiveTab] = useState<'all' | 'sachet' | 'nasa' | 'usgs' | 'gdacs' | 'weather'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [sachetAlerts, setSachetAlerts] = useState<any[]>([]);
  const [aqiData, setAqiData] = useState<any>(null);
  const [nasaEvents, setNasaEvents] = useState<NaturalEvent[]>([]);
  const [usgsEvents, setUsgsEvents] = useState<SeismicEvent[]>([]);
  const [gdacsAlerts, setGdacsAlerts] = useState<GdacsAlert[]>([]);
  const [weatherData, setWeatherData] = useState<any>(null);

  useEffect(() => {
    loadFeeds();
  }, [activeZone]);

  const loadFeeds = async () => {
    setLoading(true);
    try {
      const [sachetRes, nasaRes, usgsRes, gdacsRes, weatherRes, aqiRes] = await Promise.all([
        fetchIndiaSachetAlerts().catch(() => ({ alerts: [] })),
        fetchNasaEonetEvents().catch(() => ({ events: [] })),
        fetchEarthquakes().catch(() => ({ events: [] })),
        fetchGdacsAlerts().catch(() => ({ alerts: [] })),
        fetchLiveWeather(zoneTarget.lat, zoneTarget.lon).catch(() => null),
        fetchIndiaAirQuality(zoneTarget.lat, zoneTarget.lon).catch(() => null)
      ]);

      setSachetAlerts(sachetRes.alerts || []);
      setNasaEvents(nasaRes.events || []);
      setUsgsEvents(usgsRes.events || []);
      setGdacsAlerts(gdacsRes.alerts || []);
      setWeatherData(weatherRes);
      setAqiData(aqiRes);
    } finally {
      setLoading(false);
    }
  };

  const filteredSachet = sachetAlerts.filter(
    (a) =>
      (a.headline || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (a.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (a.areaDesc || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredNasa = nasaEvents.filter(
    (e) =>
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.categoryTitle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredUsgs = usgsEvents.filter(
    (e) =>
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.place.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredGdacs = gdacsAlerts.filter(
    (e) =>
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalCount = sachetAlerts.length + nasaEvents.length + usgsEvents.length + gdacsAlerts.length;

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 920 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Radio size={17} color="var(--accent-cyan)" />
            <div>
              <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                External Hazard Feeds
              </h2>
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                NASA EONET, USGS Earthquakes, GDACS, and Open-Meteo
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={loadFeeds} disabled={loading} className="btn btn-secondary" style={{ fontSize: 11.5 }}>
              <RefreshCw size={12} className={loading ? 'spin-anim' : ''} />
              <span>Refresh</span>
            </button>
            <button onClick={onClose} className="btn-icon" aria-label="Close modal">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div
          style={{
            padding: '10px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            background: 'var(--bg-subtle)',
            flexShrink: 0
          }}
        >
          <div className="segmented-control touch-scroll-x" style={{ maxWidth: '100%' }}>
            {[
              { id: 'all', label: `All (${totalCount})` },
              { id: 'sachet', label: `India NDMA (${sachetAlerts.length})` },
              { id: 'nasa', label: `NASA (${nasaEvents.length})` },
              { id: 'usgs', label: `USGS (${usgsEvents.length})` },
              { id: 'gdacs', label: `GDACS (${gdacsAlerts.length})` },
              { id: 'weather', label: 'Weather & AQI' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`segmented-btn ${activeTab === tab.id ? 'active' : ''}`}
                style={{ fontSize: 11, padding: '5px 10px' }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', width: 220, maxWidth: '100%', flex: '1 1 180px' }}>
            <Search size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search events..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="form-input"
              style={{ paddingLeft: 28, height: 30, fontSize: 11.5 }}
            />
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
              <RefreshCw size={20} className="spin-anim" style={{ margin: '0 auto 10px' }} />
              <div style={{ fontSize: 12.5, fontWeight: 500 }}>Loading external feeds...</div>
            </div>
          ) : (
            <>
              {(activeTab === 'all' || activeTab === 'weather') && weatherData && (
                <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                      Open-Meteo Live Weather ({zoneTarget.label})
                    </span>
                    <span className="font-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      {zoneTarget.lat.toFixed(4)}°N, {zoneTarget.lon.toFixed(4)}°E
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
                    <div style={{ background: 'var(--bg-surface)', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>TEMPERATURE</div>
                      <div className="num-tabular" style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>
                        {weatherData.temperatureCelsius != null ? `${weatherData.temperatureCelsius}°C` : '—'}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>{weatherData.weatherDescription || '—'}</div>
                    </div>
                    <div style={{ background: 'var(--bg-surface)', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>WIND</div>
                      <div className="num-tabular" style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-cyan)', marginTop: 2 }}>
                        {weatherData.windSpeedKmh != null ? `${weatherData.windSpeedKmh} km/h` : '—'}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                        Gusts: {weatherData.windGustsKmh != null ? `${weatherData.windGustsKmh} km/h` : '—'}
                      </div>
                    </div>
                    <div style={{ background: 'var(--bg-surface)', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>PRECIPITATION</div>
                      <div className="num-tabular" style={{ fontSize: 15, fontWeight: 700, color: 'var(--status-success)', marginTop: 2 }}>
                        {weatherData.precipitationMmHr != null ? `${weatherData.precipitationMmHr} mm/h` : '—'}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                        Prob: {weatherData.precipitationProbability != null ? `${weatherData.precipitationProbability}%` : '—'}
                      </div>
                    </div>
                    <div style={{ background: 'var(--bg-surface)', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>PRESSURE</div>
                      <div className="num-tabular" style={{ fontSize: 15, fontWeight: 700, color: 'var(--status-high)', marginTop: 2 }}>
                        {weatherData.surfacePressureHpa != null ? `${weatherData.surfacePressureHpa} hPa` : '—'}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>Surface</div>
                    </div>
                    {aqiData && (
                      <div style={{ background: 'var(--bg-surface)', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>AIR QUALITY (US AQI)</div>
                        <div className="num-tabular" style={{ fontSize: 15, fontWeight: 700, color: aqiData.usAqi > 150 ? 'var(--status-critical)' : 'var(--tiranga-green-light)', marginTop: 2 }}>
                          {Math.round(aqiData.usAqi)} ({aqiData.category})
                        </div>
                        <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>PM2.5: {aqiData.pm25} µg/m³</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'sachet') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tiranga-saffron-dark)', textTransform: 'uppercase' }}>
                    NDMA SACHET India Official Advisories ({filteredSachet.length})
                  </div>
                  {filteredSachet.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '6px 0' }}>No matching India SACHET advisories.</div>
                  ) : (
                    filteredSachet.slice(0, 12).map((a, idx) => (
                      <div key={a.identifier || idx} className="card" style={{ padding: 10, borderLeft: '3px solid var(--tiranga-green)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                          <span className={`badge ${a.severity === 'CRITICAL' ? 'badge-critical' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                            {a.severity || a.urgency}
                          </span>
                          <span style={{ fontSize: 12.5, fontWeight: 600 }}>{a.headline}</span>
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{a.description}</div>
                      </div>
                    ))
                  )}
                </div>
              )}
              {activeTab === 'weather' && !weatherData && (
                <div className="card" style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                  Open-Meteo live weather feed unavailable for {zoneTarget.label}.
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'nasa') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    NASA EONET ({filteredNasa.length})
                  </div>
                  {filteredNasa.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '6px 0' }}>No matching NASA events.</div>
                  ) : (
                    filteredNasa.slice(0, 15).map((ev) => (
                      <div
                        key={ev.id}
                        className="card"
                        style={{
                          padding: 10,
                          borderLeft: '3px solid var(--tiranga-saffron)',
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: 10
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12.5, fontWeight: 600 }}>{ev.title}</span>
                            <span className="badge badge-warning" style={{ fontSize: 9.5 }}>{ev.categoryTitle}</span>
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            <span className="font-mono">{ev.latitude.toFixed(2)}°N, {ev.longitude.toFixed(2)}°E</span>
                            {ev.magnitude && <span>Mag: {ev.magnitude} {ev.magnitudeUnit || ''}</span>}
                            {ev.date && <span>{new Date(ev.date).toLocaleDateString()}</span>}
                          </div>
                        </div>
                        {ev.link && (
                          <a href={ev.link} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ fontSize: 10.5, padding: '3px 8px', textDecoration: 'none' }}>
                            <span>NASA</span>
                            <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'usgs') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    USGS Earthquakes ({filteredUsgs.length})
                  </div>
                  {filteredUsgs.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '6px 0' }}>No matching seismic events.</div>
                  ) : (
                    filteredUsgs.slice(0, 15).map((eq) => {
                      const isHigh = eq.magnitude >= 5.0;
                      return (
                        <div
                          key={eq.id}
                          className="card"
                          style={{
                            padding: 10,
                            borderLeft: `3px solid ${isHigh ? 'var(--status-critical)' : 'var(--status-high)'}`,
                            display: 'flex',
                            alignItems: 'flex-start',
                            justifyContent: 'space-between',
                            gap: 10
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: 12.5, fontWeight: 600 }}>{eq.title}</span>
                              <span className={`badge ${isHigh ? 'badge-critical' : 'badge-warning'}`} style={{ fontSize: 9.5 }}>
                                M {eq.magnitude.toFixed(1)}
                              </span>
                              {eq.tsunamiFlag && <span className="badge badge-critical" style={{ fontSize: 9.5 }}>Tsunami</span>}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                              <span>{eq.place}</span>
                              <span>Depth: {eq.depthKm.toFixed(1)} km</span>
                              <span className="font-mono">{eq.latitude.toFixed(2)}°N, {eq.longitude.toFixed(2)}°E</span>
                            </div>
                          </div>
                          <a
                            href={`https://earthquake.usgs.gov/earthquakes/eventpage/${eq.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary"
                            style={{ fontSize: 10.5, padding: '3px 8px', textDecoration: 'none' }}
                          >
                            <span>USGS</span>
                            <ExternalLink size={10} />
                          </a>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'gdacs') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    GDACS Alerts ({filteredGdacs.length})
                  </div>
                  {filteredGdacs.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '6px 0' }}>No matching GDACS alerts.</div>
                  ) : (
                    filteredGdacs.slice(0, 15).map((gd) => {
                      const isRed = gd.alertLevel.toLowerCase() === 'red';
                      const isOrange = gd.alertLevel.toLowerCase() === 'orange';
                      return (
                        <div
                          key={gd.id}
                          className="card"
                          style={{
                            padding: 10,
                            borderLeft: `3px solid ${isRed ? 'var(--status-critical)' : isOrange ? 'var(--status-high)' : 'var(--status-success)'}`,
                            display: 'flex',
                            alignItems: 'flex-start',
                            justifyContent: 'space-between',
                            gap: 10
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: 12.5, fontWeight: 600 }}>{gd.title}</span>
                              <span className={`badge ${isRed ? 'badge-critical' : isOrange ? 'badge-warning' : 'badge-success'}`} style={{ fontSize: 9.5 }}>
                                {gd.alertLevel.toUpperCase()}
                              </span>
                            </div>
                            <p style={{ fontSize: 11.5, color: 'var(--text-secondary)', margin: '4px 0 0', lineHeight: 1.4 }}>{gd.description}</p>
                          </div>
                          {gd.link && (
                            <a href={gd.link} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ fontSize: 10.5, padding: '3px 8px', textDecoration: 'none', flexShrink: 0 }}>
                              <span>Report</span>
                              <ExternalLink size={10} />
                            </a>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
