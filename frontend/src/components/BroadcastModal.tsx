import React, { useState } from 'react';
import { X, Bell, Radio, Send, CheckCircle2 } from 'lucide-react';
import { broadcastPublicAlert } from '../services/api';

interface BroadcastModalProps {
  onClose: () => void;
}

export const BroadcastModal: React.FC<BroadcastModalProps> = ({ onClose }) => {
  const [zoneId, setZoneId] = useState('zone-ndma-in');
  const [headline, setHeadline] = useState('');
  const [description, setDescription] = useState('');
  const [instruction, setInstruction] = useState('');
  const [areaDesc, setAreaDesc] = useState('');
  const [severity, setSeverity] = useState<'Extreme' | 'Severe' | 'Moderate'>('Severe');
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastSuccess, setBroadcastSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBroadcasting(true);
    setErrorMsg(null);
    try {
      await broadcastPublicAlert({
        zoneId,
        headline,
        description,
        severity,
        instruction
      });
      setBroadcastSuccess(true);
    } catch (err: any) {
      setErrorMsg(`Broadcast notice: ${err.message || 'Error executing broadcast'}`);
    } finally {
      setIsBroadcasting(false);
    }
  };

  const gsmSnippet = `EMERGENCY ALERT: ${(headline || 'Alert Headline').slice(0, 40)} in ${(areaDesc || 'Target Zone').slice(0, 20)}. Dial 112 -NDMA`;

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 620 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Bell size={17} color="var(--status-high)" />
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                NDMA CAP Public Broadcast
              </h3>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Common Alerting Protocol (CAP v1.2) &amp; Cell Broadcast
              </span>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon" aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {errorMsg && (
          <div
            style={{
              padding: '8px 16px',
              background: 'var(--status-critical)',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="btn-icon" style={{ color: '#fff', width: 22, height: 22 }}>
              <X size={13} />
            </button>
          </div>
        )}

        <div className="modal-body">
          {broadcastSuccess ? (
            <div style={{ textAlign: 'center', padding: '20px 8px' }}>
              <CheckCircle2 size={40} color="var(--status-success)" style={{ margin: '0 auto 12px' }} />
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                CAP Public Alert Disseminated
              </h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 12.5, maxWidth: 420, margin: '0 auto 18px' }}>
                Alert payload transmitted to telecom cell broadcast gateways and State EOC relay nodes.
              </p>
              <button onClick={onClose} className="btn btn-primary" style={{ padding: '8px 20px' }}>
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleBroadcast} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="form-label">Severity Level</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['Extreme', 'Severe', 'Moderate'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSeverity(s)}
                      className={`btn ${severity === s ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ flex: 1, fontSize: 11.5 }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="form-label">Target Zone</label>
                <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className="form-select">
                  <option value="zone-ndma-in">All India (National Grid)</option>
                  <option value="zone-mh-mum">Mumbai Metro (BMC)</option>
                  <option value="zone-dl-ncr">Delhi NCR (DDMA)</option>
                  <option value="zone-ka-blr">Bengaluru Urban (BBMP)</option>
                  <option value="zone-tn-chn">Chennai Metro (GCC)</option>
                  <option value="zone-od-bbs">Odisha Coastal (OSDMA)</option>
                  <option value="zone-wb-kol">Kolkata (KMC)</option>
                </select>
              </div>

              <div>
                <label className="form-label">Headline</label>
                <input
                  type="text"
                  required
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Official alert headline (e.g. Heavy Rainfall & Drainage Advisory)"
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label">Target Geographic Area</label>
                <input
                  type="text"
                  required
                  value={areaDesc}
                  onChange={(e) => setAreaDesc(e.target.value)}
                  placeholder="Affected wards, districts, or river basins"
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label">Advisory Description</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe verified hazard measurements and relief guidance"
                  className="form-input"
                  style={{ resize: 'vertical' }}
                />
              </div>

              <div>
                <label className="form-label">Citizen Action Instruction</label>
                <input
                  type="text"
                  required
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  placeholder="Clear protective action for residents"
                  className="form-input"
                />
              </div>

              <div className="card" style={{ padding: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Radio size={12} /> CAP v1.2 Cell Broadcast Preview
                  </div>
                  <span className="font-mono" style={{ fontSize: 10.5, color: 'var(--accent-cyan)' }}>
                    /api/cap/feed.xml
                  </span>
                </div>

                <div style={{ marginBottom: 8, background: 'var(--bg-input)', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', marginBottom: 3 }}>
                    <span>2G/3G GSM 03.38</span>
                    <span className="num-tabular" style={{ color: gsmSnippet.length <= 93 ? 'var(--status-success)' : 'var(--status-critical)' }}>
                      {gsmSnippet.length}/93 chars
                    </span>
                  </div>
                  <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-primary)' }}>
                    {gsmSnippet}
                  </div>
                </div>

                <div style={{ background: 'var(--bg-input)', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', marginBottom: 3 }}>
                    <span>4G/5G Bilingual Alert</span>
                    <span style={{ color: 'var(--status-success)' }}>&lt; 360 chars</span>
                  </div>
                  <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    [GOVT OF INDIA / राष्ट्रीय आपदा चेतावनी] {headline}. {instruction} तत्काल सुरक्षित स्थान पर जाएं। सहायता हेतु 112 डायल करें। -NDMA
                  </div>
                </div>
              </div>

              <button type="submit" disabled={isBroadcasting} className="btn btn-saffron" style={{ padding: 10, fontSize: 12.5 }}>
                <Send size={14} />
                <span>{isBroadcasting ? 'Broadcasting...' : 'Send CAP Public Broadcast'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
