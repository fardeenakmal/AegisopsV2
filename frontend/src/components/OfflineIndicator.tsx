import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, CheckCircle2, CloudUpload } from 'lucide-react';
import { offlineStorageService } from '../services/offlineStorageService';

interface OfflineIndicatorProps {
  compact?: boolean;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ compact = false }) => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const updateStatus = async () => {
    setIsOnline(navigator.onLine);
    const count = await offlineStorageService.getPendingQueueCount();
    setPendingCount(count);
  };

  useEffect(() => {
    updateStatus();
    const handleStatus = () => updateStatus();
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);
    window.addEventListener('offline-queue-changed', handleStatus);
    const interval = setInterval(updateStatus, 10000);

    return () => {
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
      window.removeEventListener('offline-queue-changed', handleStatus);
      clearInterval(interval);
    };
  }, []);

  const handleManualSync = async () => {
    if (!isOnline || isSyncing) return;
    setIsSyncing(true);
    setSyncNotice(null);
    try {
      const result = await offlineStorageService.syncOutboxQueue();
      if (result.synced > 0) {
        setSyncNotice(`Synced ${result.synced} queued actions`);
        setTimeout(() => setSyncNotice(null), 4000);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsSyncing(false);
      updateStatus();
    }
  };

  if (compact) {
    if (!isOnline) {
      return (
        <div
          title={`Offline: ${pendingCount} actions queued`}
          className="btn-icon"
          style={{ color: 'var(--status-critical)' }}
        >
          <WifiOff size={15} />
        </div>
      );
    }
    if (pendingCount > 0) {
      return (
        <button
          onClick={handleManualSync}
          disabled={isSyncing}
          title={`${pendingCount} offline actions queued. Click to sync.`}
          className="btn-icon"
          style={{ color: 'var(--status-high)' }}
        >
          <CloudUpload size={15} className={isSyncing ? 'spin-anim' : ''} />
        </button>
      );
    }
    return (
      <div title="Online & Synced" className="btn-icon" style={{ color: 'var(--status-success)', cursor: 'default' }}>
        <Wifi size={15} />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {isOnline ? (
        pendingCount > 0 ? (
          <button
            onClick={handleManualSync}
            disabled={isSyncing}
            className="btn btn-secondary"
            style={{ fontSize: 10.5, padding: '2px 8px', height: 24, color: 'var(--status-high)' }}
          >
            <CloudUpload size={11} className={isSyncing ? 'spin-anim' : ''} />
            <span className="num-tabular">{isSyncing ? 'Syncing...' : `${pendingCount} Queued`}</span>
          </button>
        ) : (
          <span className="badge badge-success mobile-hide" style={{ fontSize: 10 }}>
            <span className="badge-dot" />
            Online
          </span>
        )
      ) : (
        <span className="badge badge-critical" style={{ fontSize: 10 }}>
          <WifiOff size={11} />
          Offline ({pendingCount})
        </span>
      )}

      {syncNotice && (
        <span className="badge badge-success" style={{ fontSize: 10 }}>
          <CheckCircle2 size={11} />
          {syncNotice}
        </span>
      )}
    </div>
  );
};
