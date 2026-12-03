import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Incident, Resource, Hospital, PredictionAlert, NaturalEvent, GdacsAlert, SeismicEvent } from '../types';
import {
  fetchLiveWeather,
  reverseGeocode,
  fetchRiverFloodTelemetry,
  harvestDistrictInfrastructure,
  fetchTacticalRoute,
  fetchEarthquakes,
  fetchNasaEonetEvents,
  fetchGdacsAlerts
} from '../services/api';
import {
  CloudRain,
  RefreshCw,
  Building2,
  CheckCircle2,
  ShieldAlert,
  Navigation,
  X
} from 'lucide-react';

interface LiveMapProps {
  incidents: Incident[];
  resources: Resource[];
  hospitals: Hospital[];
  predictions: PredictionAlert[];
  zones?: any[];
  selectedIncident: Incident | null;
  onSelectIncident: (incident: Incident) => void;
  activeZone?: string;
  theme?: 'dark' | 'light';
}

const SECTOR_COORDINATES: Record<string, { lat: number; lng: number; zoom: number; name: string }> = {
  'zone-ndma-in': { lat: 22.0, lng: 78.9629, zoom: 5, name: 'All India' },
  ALL: { lat: 22.0, lng: 78.9629, zoom: 5, name: 'All India' },
  'zone-mh-mum': { lat: 19.076, lng: 72.8777, zoom: 11, name: 'Mumbai Metro' },
  'zone-dl-ncr': { lat: 28.6139, lng: 77.209, zoom: 11, name: 'Delhi NCR' },
  'zone-ka-blr': { lat: 12.9716, lng: 77.5946, zoom: 11, name: 'Bengaluru' },
  'zone-tn-chn': { lat: 13.0827, lng: 80.2707, zoom: 11, name: 'Chennai' },
  'zone-od-bbs': { lat: 20.2961, lng: 85.8245, zoom: 9, name: 'Odisha Coastal' },
  'zone-wb-kol': { lat: 22.5726, lng: 88.3639, zoom: 11, name: 'Kolkata' }
};

export const LiveMap: React.FC<LiveMapProps> = ({
  incidents,
  resources,
  hospitals,
  predictions,
  zones = [],
  selectedIncident,
  onSelectIncident,
  activeZone = 'zone-ndma-in',
  theme = 'dark'
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [liveWeather, setLiveWeather] = useState<any>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [riverTelemetry, setRiverTelemetry] = useState<any>(null);
  const [isHarvesting, setIsHarvesting] = useState(false);
  const [harvestNotice, setHarvestNotice] = useState<string | null>(null);
  const [activeTacticalRoute, setActiveTacticalRoute] = useState<any | null>(null);
  const [dismissedNdmaAlertId, setDismissedNdmaAlertId] = useState<string | null>(null);

  const [earthquakes, setEarthquakes] = useState<SeismicEvent[]>([]);
  const [nasaEvents, setNasaEvents] = useState<NaturalEvent[]>([]);
  const [gdacsAlerts, setGdacsAlerts] = useState<GdacsAlert[]>([]);

  const [showEarthquakes, setShowEarthquakes] = useState<boolean>(true);
  const [showNasaEvents, setShowNasaEvents] = useState<boolean>(true);
  const [showGdacsAlerts, setShowGdacsAlerts] = useState<boolean>(true);
  const [showHospitals, setShowHospitals] = useState<boolean>(true);

  useEffect(() => {
    fetchEarthquakes().then((res) => setEarthquakes(res.events || [])).catch(() => {});
    fetchNasaEonetEvents().then((res) => setNasaEvents(res.events || [])).catch(() => {});
    fetchGdacsAlerts().then((res) => setGdacsAlerts(res.alerts || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const initialSector = SECTOR_COORDINATES[activeZone] || SECTOR_COORDINATES['zone-ndma-in'];
      const map = L.map(mapContainerRef.current, {
        center: [initialSector.lat, initialSector.lng],
        zoom: initialSector.zoom,
        minZoom: 3,
        maxZoom: 18,
        zoomControl: false,
        attributionControl: false
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        minZoom: 3,
        maxZoom: 19,
        subdomains: 'abc',
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);
      tileLayerRef.current = tileLayer;

      const layerGroup = L.layerGroup().addTo(map);
      layerGroupRef.current = layerGroup;
      mapInstanceRef.current = map;

      map.on('click', async (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        const popup = L.popup()
          .setLatLng([lat, lng])
          .setContent('<div style="font-size:11px; padding:2px; color:var(--text-secondary);">Querying location telemetry...</div>')
          .openOn(map);

        try {
          const [geo, weather] = await Promise.all([
            reverseGeocode(lat, lng),
            fetchLiveWeather(lat, lng)
          ]);

          popup.setContent(`
            <div style="font-family: Inter, sans-serif; min-width: 210px; color: var(--text-primary);">
              <div style="font-size: 10px; font-weight: 600; color: var(--accent-cyan); text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 3px;">
                Location Telemetry
              </div>
              <div style="font-size: 12px; font-weight: 600; color: var(--text-primary); line-height: 1.35;">${geo.displayName}</div>
              <div style="font-size: 10px; margin-top: 4px; color: var(--text-muted); font-family: monospace;">
                ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E
              </div>
              <div style="margin-top: 6px; padding: 5px 7px; background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 4px; font-size: 11px; color: var(--text-secondary);">
                <b>${weather.temperatureCelsius}°C</b> (${weather.weatherDescription}) &bull; ${weather.windSpeedKmh} km/h &bull; ${weather.precipitationMmHr} mm/h
              </div>
            </div>
          `);
        } catch {
          popup.setContent(`
            <div style="font-size:11px; color:var(--text-primary);">
              <b>Coordinates:</b> ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E
            </div>
          `);
        }
      });

      const handleResize = () => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      };

      const t1 = setTimeout(handleResize, 80);
      const t2 = setTimeout(handleResize, 300);
      const t3 = setTimeout(handleResize, 800);
      window.addEventListener('resize', handleResize);

      let resizeObserver: ResizeObserver | null = null;
      if (mapContainerRef.current && typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => handleResize());
        resizeObserver.observe(mapContainerRef.current);
      }

      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
        window.removeEventListener('resize', handleResize);
        if (resizeObserver) resizeObserver.disconnect();
        if (mapInstanceRef.current) {
          mapInstanceRef.current.stop();
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }
      };
    }
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const sector = SECTOR_COORDINATES[activeZone] || SECTOR_COORDINATES['zone-ndma-in'];
    map.flyTo([sector.lat, sector.lng], sector.zoom, { duration: 0.9 });
    const resizeTimer = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 200);

    fetchSectorWeather(sector.lat, sector.lng);
    return () => clearTimeout(resizeTimer);
    fetchSectorRiver(sector.lat, sector.lng);
  }, [activeZone]);

  const fetchSectorWeather = async (lat?: number, lng?: number) => {
    const map = mapInstanceRef.current;
    const targetLat = lat ?? map?.getCenter().lat ?? 21.5;
    const targetLng = lng ?? map?.getCenter().lng ?? 79.0;
    setWeatherLoading(true);
    try {
      const data = await fetchLiveWeather(targetLat, targetLng);
      setLiveWeather(data);
    } catch (err) {
      console.error('[Weather Fetch Error]', err);
    } finally {
      setWeatherLoading(false);
    }
  };

  const fetchSectorRiver = async (lat?: number, lng?: number) => {
    const map = mapInstanceRef.current;
    const targetLat = lat ?? map?.getCenter().lat ?? 19.076;
    const targetLng = lng ?? map?.getCenter().lng ?? 72.8777;
    try {
      const flood = await fetchRiverFloodTelemetry(targetLat, targetLng);
      setRiverTelemetry(flood);
    } catch (err) {
      console.warn('[River Telemetry Error]', err);
    }
  };

  const handleHarvestInfrastructure = async () => {
    const sector = SECTOR_COORDINATES[activeZone] || SECTOR_COORDINATES['zone-mh-mum'];
    setIsHarvesting(true);
    setHarvestNotice(null);
    try {
      const res = await harvestDistrictInfrastructure(sector.lat, sector.lng, 10000, activeZone);
      setHarvestNotice(
        `Synced ${res.totalCount} OSM units (${res.hydration?.addedHospitals || 0} hospitals, ${res.hydration?.addedResources || 0} stations)`
      );
      setTimeout(() => setHarvestNotice(null), 6000);
    } catch (err: any) {
      setHarvestNotice(`Sync notice: ${err.message || 'Complete'}`);
      setTimeout(() => setHarvestNotice(null), 5000);
    } finally {
      setIsHarvesting(false);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      const sector = SECTOR_COORDINATES[activeZone] || SECTOR_COORDINATES['zone-ndma-in'];
      fetchSectorWeather(sector.lat, sector.lng);
      fetchSectorRiver(sector.lat, sector.lng);
    }, 60000);
    return () => clearInterval(interval);
  }, [activeZone]);

  useEffect(() => {
    if (!selectedIncident) {
      setActiveTacticalRoute(null);
      return;
    }

    let cancelled = false;
    const computeRoute = async () => {
      const candidate = resources.find((r) => r.status === 'AVAILABLE') || resources[0];
      if (!candidate) return;

      try {
        const route = await fetchTacticalRoute(
          candidate.latitude,
          candidate.longitude,
          selectedIncident.latitude,
          selectedIncident.longitude
        );
        if (!cancelled && route) {
          setActiveTacticalRoute({ ...route, unitCallSign: candidate.callSign });
        }
      } catch (err) {
        console.warn('[Tactical Route Calc Error]', err);
      }
    };

    computeRoute();
    return () => {
      cancelled = true;
    };
  }, [selectedIncident, resources]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    // Risk Zones
    zones.forEach((zone: any) => {
      const lat = typeof zone.latitude === 'number' ? zone.latitude : parseFloat(zone.latitude);
      const lng = typeof zone.longitude === 'number' ? zone.longitude : parseFloat(zone.longitude);
      if (isNaN(lat) || isNaN(lng)) return;

      const score = typeof zone.riskScore === 'number' ? zone.riskScore : parseFloat(zone.riskScore || '0');
      const level = zone.currentRiskLevel || (score >= 80 ? 'CRITICAL' : score >= 65 ? 'HIGH' : score >= 45 ? 'MEDIUM' : 'LOW');
      const zoneColor = level === 'CRITICAL' ? '#dc2626' : level === 'HIGH' ? '#ea580c' : level === 'MEDIUM' ? '#d97706' : '#059669';
      const radiusMeters = zone.level === 'NATIONAL' ? 180000 : zone.level === 'STATE' ? 80000 : 28000;

      const zoneCircle = L.circle([lat, lng], {
        radius: radiusMeters,
        color: zoneColor,
        fillColor: zoneColor,
        fillOpacity: 0.08,
        weight: 1.25,
        dashArray: level === 'CRITICAL' ? '4, 6' : undefined
      }).bindPopup(`
        <div style="font-family: Inter, sans-serif; min-width: 210px; color: var(--text-primary);">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 4px;">
            <span style="font-size: 10px; font-weight: 600; color: var(--text-muted); font-family: monospace;">${zone.code || zone.id}</span>
            <span style="font-size: 10px; font-weight: 600; color: #fff; background: ${zoneColor}; padding: 1px 6px; border-radius: 4px;">
              ${level} (${score.toFixed(0)}/100)
            </span>
          </div>
          <div style="font-size: 12.5px; font-weight: 600; color: var(--text-primary); margin-bottom: 3px;">${zone.name}</div>
          <div style="font-size: 11px; color: var(--text-secondary);">
            ${zone.level} &bull; Hazard: ${zone.primaryHazard || 'MULTI_HAZARD'} &bull; Pop: ${(Number(zone.population || 0) / 1000000).toFixed(1)}M
          </div>
        </div>
      `);

      layerGroup.addLayer(zoneCircle);
    });

    // Prediction Threat Overlays
    predictions.forEach((pred) => {
      if (!pred.isActive || pred.latitude == null || pred.longitude == null) return;
      const centerLat = pred.latitude;
      const centerLng = pred.longitude;
      const radiusMeters = pred.riskType === 'CYCLONE_LANDFALL' ? 45000 : 8000;

      const threatCircle = L.circle([centerLat, centerLng], {
        radius: radiusMeters,
        color: '#dc2626',
        fillColor: '#ef4444',
        fillOpacity: 0.12,
        weight: 1.5,
        dashArray: '5, 6'
      }).bindPopup(`
        <div style="font-family: Inter, sans-serif; min-width: 210px; color: var(--text-primary);">
          <div style="font-size: 10px; font-weight: 600; color: #dc2626; text-transform: uppercase;">${pred.riskType}</div>
          <div style="font-size: 12px; font-weight: 600; margin: 3px 0;">${pred.title}</div>
          <p style="font-size: 11px; color: var(--text-secondary); margin: 4px 0;">${pred.summary}</p>
          <div style="font-size: 10px; color: var(--text-muted);">Risk: <b>${pred.riskScore}/100</b> (${pred.severityLabel})</div>
        </div>
      `);
      layerGroup.addLayer(threatCircle);
    });

    // Incidents
    incidents.forEach((inc) => {
      const isCritical = inc.severityLabel === 'CRITICAL';
      const isSelected = selectedIncident?.id === inc.id;
      const markerColor = isCritical ? '#dc2626' : inc.severityLabel === 'HIGH' ? '#d97706' : '#2563eb';
      const isUsgs = inc.id.startsWith('inc-usgs');
      const codeChar = isUsgs ? 'Q' : inc.type === 'FLOOD' ? 'W' : inc.type === 'FIRE' ? 'F' : '!';

      const customIcon = L.divIcon({
        className: 'custom-incident-pin',
        html: `
          <div style="position: relative; width: 26px; height: 26px; display: flex; align-items: center; justify-content: center; cursor: pointer;">
            ${
              isSelected
                ? `<div style="position: absolute; width: 26px; height: 26px; border-radius: 50%; border: 2px solid ${markerColor}; opacity: 0.7;"></div>`
                : ''
            }
            <div style="
              width: ${isSelected ? '20px' : '16px'};
              height: ${isSelected ? '20px' : '16px'};
              border-radius: 50%;
              background: ${markerColor};
              border: 2px solid #ffffff;
              box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
              display: flex;
              align-items: center;
              justify-content: center;
              color: #ffffff;
              font-size: 9px;
              font-weight: 700;
              font-family: Inter, sans-serif;
            ">${codeChar}</div>
          </div>
        `,
        iconSize: [26, 26],
        iconAnchor: [13, 13]
      });

      const marker = L.marker([inc.latitude, inc.longitude], { icon: customIcon });
      marker.on('click', () => onSelectIncident(inc));
      marker.bindPopup(`
        <div style="font-family: Inter, sans-serif; min-width: 220px; color: var(--text-primary);">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
            <span style="font-size: 10px; font-weight: 600; color: var(--text-muted); font-family: monospace;">${inc.trackingCode}</span>
            <span style="font-size: 10px; font-weight: 600; color: ${markerColor};">
              ${inc.severityLabel} (${inc.severityScore.toFixed(0)})
            </span>
          </div>
          <div style="font-size: 12.5px; font-weight: 600; margin-bottom: 3px;">${inc.title}</div>
          <div style="font-size: 11px; color: var(--text-secondary); margin-bottom: 6px;">${inc.address}</div>
          ${
            isUsgs
              ? `<div style="font-size: 10.5px; color: var(--text-muted);">Source: USGS Seismic Feed</div>`
              : `<div style="font-size: 10.5px; color: var(--text-secondary);">Trapped: <b>${inc.estimatedTrapped}</b> &bull; Casualties: <b>${inc.estimatedCasualties}</b> &bull; Reports: <b>${inc.reportCount}</b></div>`
          }
        </div>
      `);

      layerGroup.addLayer(marker);
    });

    // USGS Earthquakes
    if (showEarthquakes) {
      earthquakes.forEach((eq) => {
        const isHigh = eq.magnitude >= 5.0;
        const color = isHigh ? '#ef4444' : '#f59e0b';
        const quakeCircle = L.circle([eq.latitude, eq.longitude], {
          radius: Math.max(15000, eq.magnitude * 16000),
          color,
          fillColor: color,
          fillOpacity: 0.18,
          weight: 1.5
        }).bindPopup(`
          <div style="font-family: Inter, sans-serif; min-width: 200px; color: var(--text-primary);">
            <div style="font-size: 10px; font-weight: 600; color: ${color}; text-transform: uppercase;">USGS Earthquake</div>
            <div style="font-size: 12.5px; font-weight: 600; margin: 3px 0;">M ${eq.magnitude.toFixed(1)} - ${eq.place}</div>
            <div style="font-size: 11px; color: var(--text-secondary);">Depth: ${eq.depthKm.toFixed(1)} km &bull; ${eq.latitude.toFixed(2)}°N, ${eq.longitude.toFixed(2)}°E</div>
            ${eq.tsunamiFlag ? '<div style="margin-top:4px; font-size:10px; color:#dc2626; font-weight:600;">Tsunami Advisory Active</div>' : ''}
            <div style="margin-top:6px;"><a href="https://earthquake.usgs.gov/earthquakes/eventpage/${eq.id}" target="_blank" rel="noopener noreferrer" style="font-size:11px; color:var(--accent-cyan); text-decoration:none; font-weight:500;">View on USGS &rarr;</a></div>
          </div>
        `);
        layerGroup.addLayer(quakeCircle);
      });
    }

    // NASA EONET Natural Events
    if (showNasaEvents) {
      nasaEvents.forEach((ev) => {
        const isFire = ev.category.toLowerCase().includes('fire');
        const color = isFire ? '#ea580c' : '#7c3aed';

        const evIcon = L.divIcon({
          className: 'nasa-event-pin',
          html: `
            <div style="
              width: 14px;
              height: 14px;
              border-radius: 3px;
              background: ${color};
              border: 1.5px solid #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 8px;
              font-weight: 700;
              color: #ffffff;
              box-shadow: 0 1px 4px rgba(0,0,0,0.3);
            ">N</div>
          `,
          iconSize: [14, 14],
          iconAnchor: [7, 7]
        });

        const evMarker = L.marker([ev.latitude, ev.longitude], { icon: evIcon }).bindPopup(`
          <div style="font-family: Inter, sans-serif; min-width: 210px; color: var(--text-primary);">
            <div style="font-size: 10px; font-weight: 600; color: ${color}; text-transform: uppercase;">NASA EONET</div>
            <div style="font-size: 12.5px; font-weight: 600; margin: 3px 0;">${ev.title}</div>
            <div style="font-size: 11px; color: var(--text-secondary);">Category: ${ev.categoryTitle}</div>
            ${ev.date ? `<div style="font-size: 10px; color: var(--text-muted); margin-top: 3px;">${new Date(ev.date).toLocaleDateString()}</div>` : ''}
            ${ev.link ? `<div style="margin-top:6px;"><a href="${ev.link}" target="_blank" rel="noopener noreferrer" style="font-size:11px; color:var(--accent-cyan); text-decoration:none; font-weight:500;">NASA Telemetry &rarr;</a></div>` : ''}
          </div>
        `);
        layerGroup.addLayer(evMarker);
      });
    }

    // GDACS Global Alerts
    if (showGdacsAlerts) {
      gdacsAlerts.forEach((gd) => {
        if (!gd.latitude || !gd.longitude) return;
        const isRed = gd.alertLevel.toLowerCase() === 'red';
        const isOrange = gd.alertLevel.toLowerCase() === 'orange';
        const color = isRed ? '#ef4444' : isOrange ? '#f97316' : '#10b981';

        const gdacsIcon = L.divIcon({
          className: 'gdacs-pin',
          html: `
            <div style="
              width: 16px;
              height: 16px;
              border-radius: 3px;
              background: ${color};
              border: 1.5px solid #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 8px;
              font-weight: 700;
              color: #ffffff;
              box-shadow: 0 1px 4px rgba(0,0,0,0.3);
            ">${gd.eventType}</div>
          `,
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        });

        const gdMarker = L.marker([gd.latitude, gd.longitude], { icon: gdacsIcon }).bindPopup(`
          <div style="font-family: Inter, sans-serif; min-width: 220px; color: var(--text-primary);">
            <div style="font-size: 10px; font-weight: 600; color: ${color}; text-transform: uppercase;">GDACS Alert (${gd.alertLevel})</div>
            <div style="font-size: 12px; font-weight: 600; margin: 3px 0;">${gd.title}</div>
            <p style="font-size: 11px; color: var(--text-secondary); margin: 4px 0; line-height: 1.35;">${gd.description}</p>
            ${gd.link ? `<div style="margin-top:6px;"><a href="${gd.link}" target="_blank" rel="noopener noreferrer" style="font-size:11px; color:var(--accent-cyan); text-decoration:none; font-weight:500;">Report &rarr;</a></div>` : ''}
          </div>
        `);
        layerGroup.addLayer(gdMarker);
      });
    }

    // Hospitals
    if (showHospitals) {
      hospitals.forEach((hosp) => {
        const hospIcon = L.divIcon({
          className: 'custom-hosp-pin',
          html: `
            <div style="
              width: 18px;
              height: 18px;
              border-radius: 4px;
              background: #0284c7;
              border: 1.5px solid #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              color: #ffffff;
              font-size: 10px;
              font-weight: 700;
              box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
            ">H</div>
          `,
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        });

        const hospMarker = L.marker([hosp.latitude, hosp.longitude], { icon: hospIcon }).bindPopup(`
          <div style="font-family: Inter, sans-serif; min-width: 200px; color: var(--text-primary);">
            <div style="font-size: 10px; font-weight: 600; color: #0284c7; text-transform: uppercase;">Trauma Center</div>
            <div style="font-size: 12px; font-weight: 600; margin: 2px 0;">${hosp.name}</div>
            <div style="font-size: 11px; color: var(--text-secondary); margin-bottom: 6px;">${hosp.address || 'Address unlisted'}</div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; font-size: 10.5px;">
              <div style="background: var(--bg-card); padding: 4px 6px; border-radius: 4px; border: 1px solid var(--border-subtle);">
                Beds: <b>${hosp.totalBeds ? `${hosp.availableBeds ?? 0}/${hosp.totalBeds}` : 'Unreported'}</b>
              </div>
              <div style="background: var(--bg-card); padding: 4px 6px; border-radius: 4px; border: 1px solid var(--border-subtle);">
                ICU: <b>${hosp.totalIcuBeds ? `${hosp.availableIcuBeds ?? 0}/${hosp.totalIcuBeds}` : 'Unreported'}</b>
              </div>
            </div>
          </div>
        `);

        layerGroup.addLayer(hospMarker);
      });
    }

    // Fleet Units
    resources.forEach((res) => {
      const isAvailable = res.status === 'AVAILABLE';
      const unitChar =
        res.type === 'NDRF_BATTALION'
          ? 'N'
          : res.type === 'AMBULANCE'
          ? 'A'
          : res.type === 'FIRE_TRUCK'
          ? 'F'
          : res.type === 'RESCUE_BOAT'
          ? 'B'
          : 'R';

      const resIcon = L.divIcon({
        className: 'custom-resource-pin',
        html: `
          <div style="
            width: 18px;
            height: 18px;
            border-radius: 50%;
            background: ${isAvailable ? '#059669' : '#d97706'};
            border: 1.5px solid #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #ffffff;
            font-size: 9px;
            font-weight: 700;
            box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
          ">${unitChar}</div>
        `,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      });

      const resMarker = L.marker([res.latitude, res.longitude], { icon: resIcon }).bindPopup(`
        <div style="font-family: Inter, sans-serif; min-width: 190px; color: var(--text-primary);">
          <div style="font-size: 10px; font-weight: 600; color: ${isAvailable ? '#059669' : '#d97706'}; text-transform: uppercase;">
            ${res.status}
          </div>
          <div style="font-size: 12px; font-weight: 600;">${res.callSign}</div>
          <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">${res.baseStationName}</div>
          <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px;">Crew: ${res.crewCount} &bull; ${res.contactRadio || 'VHF TAC'}</div>
        </div>
      `);

      layerGroup.addLayer(resMarker);
    });

    // OSRM Tactical Route
    if (activeTacticalRoute?.geometryCoordinates?.length) {
      const latLngs = activeTacticalRoute.geometryCoordinates.map(
        ([lon, lat]: [number, number]) => [lat, lon] as [number, number]
      );

      const isRerouted = !!activeTacticalRoute.isImpassableDueToFlood;
      const polyline = L.polyline(latLngs, {
        color: isRerouted ? '#dc2626' : '#2563eb',
        weight: 4,
        opacity: 0.85,
        dashArray: isRerouted ? '6, 6' : undefined
      });

      polyline.bindPopup(`
        <div style="font-family: Inter, sans-serif; min-width: 210px; color: var(--text-primary);">
          <div style="font-size: 10px; font-weight: 600; color: ${isRerouted ? '#dc2626' : '#2563eb'}; text-transform: uppercase;">
            ${isRerouted ? 'Flood Detour Active' : 'OSRM Emergency Route'}
          </div>
          <div style="font-size: 12.5px; font-weight: 600; margin-top: 3px;">
            ${(activeTacticalRoute.distanceMeters / 1000).toFixed(1)} km &bull; ${activeTacticalRoute.durationMinutes} mins ETA
          </div>
          <div style="font-size: 10.5px; color: var(--text-muted); margin-top: 4px;">
            ${activeTacticalRoute.unitCallSign || 'Assigned Unit'} &rarr; Incident Site
          </div>
        </div>
      `);

      layerGroup.addLayer(polyline);
    }
  }, [
    incidents,
    resources,
    hospitals,
    predictions,
    zones,
    selectedIncident,
    activeTacticalRoute,
    earthquakes,
    nasaEvents,
    gdacsAlerts,
    showEarthquakes,
    showNasaEvents,
    showGdacsAlerts,
    showHospitals
  ]);

  const topNdmaAlert = predictions.find(
    (p) => p.isActive && (p.title.includes('NDMA Sachet') || p.title.includes('Red Alert') || p.riskScore >= 80) && p.id !== dismissedNdmaAlertId
  );

  return (
    <div className="panel" style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%', background: 'var(--bg-canvas)' }} />

      {/* Active Alert Banner */}
      {topNdmaAlert && (
        <div className={`ndma-alert-banner ${topNdmaAlert.severityLabel === 'CRITICAL' || topNdmaAlert.riskScore >= 85 ? 'critical' : 'warning'}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <ShieldAlert
              size={15}
              color={
                topNdmaAlert.severityLabel === 'CRITICAL' || topNdmaAlert.riskScore >= 85
                  ? 'var(--status-critical)'
                  : 'var(--status-high)'
              }
              style={{ flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="badge badge-critical" style={{ fontSize: 9, padding: '1px 5px' }}>
                  NDMA CAP
                </span>
                <span className="ndma-alert-title">{topNdmaAlert.title}</span>
              </div>
              <div className="ndma-alert-summary">{topNdmaAlert.summary}</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <span className="num-tabular mobile-hide" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {topNdmaAlert.riskScore.toFixed(0)}/100
            </span>
            <button
              onClick={() => setDismissedNdmaAlertId(topNdmaAlert.id)}
              className="btn-icon"
              style={{ width: 22, height: 22 }}
              title="Dismiss alert"
              aria-label="Dismiss alert"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Active Route Pill */}
      {activeTacticalRoute && (
        <div
          className="hud-card"
          style={{
            position: 'absolute',
            bottom: 48,
            left: 10,
            maxWidth: 'calc(100% - 62px)',
            padding: '6px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            zIndex: 410
          }}
        >
          <Navigation
            size={13}
            color={activeTacticalRoute.isImpassableDueToFlood ? 'var(--status-critical)' : 'var(--accent-blue)'}
            style={{ flexShrink: 0 }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
              <span className="num-tabular">{(activeTacticalRoute.distanceMeters / 1000).toFixed(1)} km</span> &bull;{' '}
              <span className="num-tabular">{activeTacticalRoute.durationMinutes} min ETA</span>
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeTacticalRoute.isImpassableDueToFlood
                ? 'Flood detour active'
                : activeTacticalRoute.unitCallSign || 'Route active'}
            </div>
          </div>
          <button
            onClick={() => setActiveTacticalRoute(null)}
            className="btn-icon"
            style={{ width: 20, height: 20, marginLeft: 'auto' }}
            title="Dismiss route"
            aria-label="Dismiss route"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Bottom Map Controls Bar (Clear of bottom-right zoom controls) */}
      <div
        style={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          right: 54,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          pointerEvents: 'none',
          zIndex: 400,
          flexWrap: 'wrap',
          maxWidth: 'calc(100% - 64px)'
        }}
      >
        {/* Weather & River Readout */}
        {liveWeather && (
          <div
            className="hud-card"
            style={{
              padding: '4px 8px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11,
              pointerEvents: 'auto'
            }}
          >
            <CloudRain size={12} color="var(--accent-cyan)" />
            <span className="num-tabular" style={{ fontWeight: 600 }}>
              {liveWeather.temperatureCelsius}°C
            </span>
            <span className="mobile-hide num-tabular" style={{ color: 'var(--text-secondary)' }}>
              &bull; {liveWeather.windSpeedKmh} km/h &bull; {liveWeather.precipitationMmHr} mm/h
            </span>
            {riverTelemetry && (
              <span
                className="num-tabular"
                style={{
                  color: riverTelemetry.isFloodingImminent ? 'var(--status-critical)' : 'var(--accent-cyan)',
                  fontWeight: 600
                }}
              >
                &bull; {riverTelemetry.riverDischargeM3s} m³/s
              </span>
            )}
            <button
              onClick={() => {
                fetchSectorWeather();
                fetchSectorRiver();
              }}
              disabled={weatherLoading}
              className="btn-icon"
              style={{ width: 20, height: 20 }}
              title="Refresh weather"
              aria-label="Refresh weather"
            >
              <RefreshCw size={11} className={weatherLoading ? 'spin-anim' : ''} />
            </button>
          </div>
        )}

        {/* Layer Toggles & OSM Sync */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            pointerEvents: 'auto',
            overflowX: 'auto',
            maxWidth: '100%',
            scrollbarWidth: 'none'
          }}
        >
          <div className="hud-card" style={{ display: 'flex', alignItems: 'center', gap: 2, padding: 2, flexShrink: 0 }}>
            {[
              { active: showEarthquakes, toggle: () => setShowEarthquakes((p) => !p), label: `Quakes (${earthquakes.length})` },
              { active: showNasaEvents, toggle: () => setShowNasaEvents((p) => !p), label: `NASA (${nasaEvents.length})` },
              { active: showGdacsAlerts, toggle: () => setShowGdacsAlerts((p) => !p), label: `GDACS (${gdacsAlerts.length})` },
              { active: showHospitals, toggle: () => setShowHospitals((p) => !p), label: `Hospitals (${hospitals.length})` }
            ].map((layer) => (
              <button
                key={layer.label}
                onClick={layer.toggle}
                style={{
                  fontSize: 10.5,
                  fontWeight: 500,
                  padding: '3px 7px',
                  borderRadius: 4,
                  border: '1px solid transparent',
                  background: layer.active ? 'var(--bg-active)' : 'transparent',
                  color: layer.active ? 'var(--text-primary)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {layer.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleHarvestInfrastructure}
            disabled={isHarvesting}
            className="btn btn-secondary"
            style={{ fontSize: 11, padding: '4px 8px', height: 26, flexShrink: 0 }}
            title="Sync local hospitals and stations from OpenStreetMap"
          >
            <Building2 size={12} />
            <span className="mobile-hide">{isHarvesting ? 'Syncing...' : 'Sync OSM'}</span>
          </button>

          {harvestNotice && (
            <div
              className="hud-card"
              style={{
                padding: '4px 8px',
                fontSize: 10.5,
                color: 'var(--status-success)',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                flexShrink: 0
              }}
            >
              <CheckCircle2 size={11} />
              <span>{harvestNotice}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
