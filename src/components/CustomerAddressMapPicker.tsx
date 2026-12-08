import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, LocateFixed, MapPin, Minus, Plus, Search } from 'lucide-react';
import { SHOP_DELIVERY_ORIGIN } from '../data/services';
import { useLanguage } from '../context/LanguageContext';
import { isValidPhPhone, sanitizePhPhone } from '../lib/validation';
import type { CustomerAddress } from '../types/domain';

interface CustomerAddressMapPickerProps {
  initialPhoneNumber?: string;
  onSave: (address: CustomerAddress) => void | Promise<void>;
  onCancel: () => void;
}

interface GeoPoint {
  latitude: number;
  longitude: number;
}

interface SearchResult extends GeoPoint {
  place_id: number;
  display_name: string;
}

interface NominatimSearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface Tile {
  key: string;
  url: string;
  left: number;
  top: number;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 3;
const MAX_ZOOM = 19;
const INITIAL_POINT: GeoPoint = SHOP_DELIVERY_ORIGIN;
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

let nominatimQueue: Promise<void> = Promise.resolve();
let nextNominatimRequestAt = 0;

function delay(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

async function requestNominatim<T>(url: string, signal: AbortSignal): Promise<T> {
  const request = nominatimQueue.then(async () => {
    const wait = Math.max(0, nextNominatimRequestAt - Date.now());
    if (wait) await delay(wait);
    if (signal.aborted) throw new DOMException('Request aborted', 'AbortError');

    nextNominatimRequestAt = Date.now() + 1100;
    const controller = new AbortController();
    let timedOut = false;
    const abortFromCaller = () => controller.abort(signal.reason);
    signal.addEventListener('abort', abortFromCaller, { once: true });
    if (signal.aborted) abortFromCaller();
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15_000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error('Address search is temporarily unavailable. Please try again.');
      return await response.json() as T;
    } catch (error) {
      if (signal.aborted) throw error;
      if (timedOut) throw new Error('Address search is taking too long. Check your connection and try again.');
      if (error instanceof SyntaxError) throw new Error('Address search returned an unreadable response. Please try again.');
      if (error instanceof Error && error.message === 'Address search is temporarily unavailable. Please try again.') throw error;
      throw new Error('Unable to search addresses right now. Check your connection and try again.');
    } finally {
      window.clearTimeout(timeoutId);
      signal.removeEventListener('abort', abortFromCaller);
    }
  });
  nominatimQueue = request.then(() => undefined, () => undefined);
  return request;
}

function project(point: GeoPoint, zoom: number) {
  const worldSize = TILE_SIZE * 2 ** zoom;
  const latitude = Math.max(-85.05112878, Math.min(85.05112878, point.latitude));
  const sinLatitude = Math.sin((latitude * Math.PI) / 180);
  return {
    x: ((point.longitude + 180) / 360) * worldSize,
    y: (0.5 - Math.log((1 + sinLatitude) / (1 - sinLatitude)) / (4 * Math.PI)) * worldSize,
  };
}

function unproject(x: number, y: number, zoom: number): GeoPoint {
  const worldSize = TILE_SIZE * 2 ** zoom;
  const wrappedX = ((x % worldSize) + worldSize) % worldSize;
  const clampedY = Math.max(0, Math.min(worldSize, y));
  const longitude = (wrappedX / worldSize) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * clampedY) / worldSize;
  return {
    latitude: (180 / Math.PI) * Math.atan(Math.sinh(n)),
    longitude,
  };
}

function formatCoordinate(value: number) {
  return value.toFixed(6);
}

function createAddressId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function CustomerAddressMapPicker({ initialPhoneNumber, onSave, onCancel }: CustomerAddressMapPickerProps) {
  const { t } = useLanguage();
  const mapRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    center: { x: number; y: number };
  } | null>(null);
  const searchController = useRef<AbortController | null>(null);
  const reverseController = useRef<AbortController | null>(null);
  const reverseRequestId = useRef(0);
  const lastWheelZoomAt = useRef(0);
  const addressLabelInputRef = useRef<HTMLInputElement>(null);
  const [point, setPoint] = useState<GeoPoint>(INITIAL_POINT);
  const [hasPlacedPin, setHasPlacedPin] = useState(false);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [zoom, setZoom] = useState(16);
  const [mapSize, setMapSize] = useState({ width: 680, height: 340 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [label, setLabel] = useState('');
  const [phoneNumber, setPhoneNumber] = useState(() => initialPhoneNumber ? sanitizePhPhone(initialPhoneNumber) : '');
  const [selectedAddress, setSelectedAddress] = useState('');
  const [addressStatus, setAddressStatus] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [failedTileKeys, setFailedTileKeys] = useState<Set<string>>(() => new Set());
  const [tileRetryVersion, setTileRetryVersion] = useState(0);

  useEffect(() => {
    const element = mapRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      setMapSize({
        width: Math.max(1, entry.contentRect.width),
        height: Math.max(1, entry.contentRect.height),
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => {
    searchController.current?.abort();
    reverseController.current?.abort();
  }, []);

  const tiles = useMemo<Tile[]>(() => {
    const centerWorld = project(point, zoom);
    const originX = centerWorld.x - mapSize.width / 2 - dragOffset.x;
    const originY = centerWorld.y - mapSize.height / 2 - dragOffset.y;
    const firstTileX = Math.floor(originX / TILE_SIZE);
    const firstTileY = Math.floor(originY / TILE_SIZE);
    const lastTileX = Math.floor((originX + mapSize.width) / TILE_SIZE);
    const lastTileY = Math.floor((originY + mapSize.height) / TILE_SIZE);
    const tileCount = 2 ** zoom;
    const visibleTiles: Tile[] = [];

    for (let tileY = firstTileY; tileY <= lastTileY; tileY += 1) {
      if (tileY < 0 || tileY >= tileCount) continue;
      for (let tileX = firstTileX; tileX <= lastTileX; tileX += 1) {
        const wrappedX = ((tileX % tileCount) + tileCount) % tileCount;
        visibleTiles.push({
          key: `${zoom}/${tileX}/${tileY}`,
          url: TILE_URL.replace('{z}', String(zoom)).replace('{x}', String(wrappedX)).replace('{y}', String(tileY)),
          left: tileX * TILE_SIZE - originX,
          top: tileY * TILE_SIZE - originY,
        });
      }
    }
    return visibleTiles;
  }, [point, zoom, mapSize, dragOffset]);

  async function reverseGeocode(nextPoint: GeoPoint) {
    const requestId = reverseRequestId.current + 1;
    reverseRequestId.current = requestId;
    reverseController.current?.abort();
    const controller = new AbortController();
    reverseController.current = controller;
    setSelectedAddress('');
    setAddressStatus('Looking up this location…');

    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('zoom', '18');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('lat', String(nextPoint.latitude));
    url.searchParams.set('lon', String(nextPoint.longitude));

    try {
      const result = await requestNominatim<{ display_name?: string }>(url.toString(), controller.signal);
      if (requestId !== reverseRequestId.current) return;
      if (result.display_name) {
        setSelectedAddress(result.display_name);
        setAddressStatus('');
      } else {
        setAddressStatus('No address found here. The coordinates will still be saved.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (requestId === reverseRequestId.current) {
        setAddressStatus('Address lookup failed. The coordinates will still be saved.');
      }
    }
  }

  useEffect(() => {
    void reverseGeocode(INITIAL_POINT);
    // The initial pin is intentionally reverse-geocoded once when the picker opens.
  }, []);

  function selectPoint(nextPoint: GeoPoint, address?: string) {
    setPoint(nextPoint);
    setHasPlacedPin(true);
    setLocationConfirmed(false);
    setDragOffset({ x: 0, y: 0 });
    setSearchResults([]);
    setFormError('');
    if (address) {
      reverseRequestId.current += 1;
      reverseController.current?.abort();
      setSelectedAddress(address);
      setAddressStatus('');
    } else {
      void reverseGeocode(nextPoint);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    const cleanQuery = query.trim();
    if (!cleanQuery) return;
    searchController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    setSearching(true);
    setFormError('');

    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('limit', '5');
    url.searchParams.set('q', cleanQuery);

    try {
      const results = await requestNominatim<NominatimSearchResult[]>(
        url.toString(),
        controller.signal,
      );
      if (searchController.current !== controller) return;
      const mappedResults = results.flatMap((result) => {
        const latitude = Number(result.lat);
        const longitude = Number(result.lon);
        return Number.isFinite(latitude) && Number.isFinite(longitude)
          ? [{
              place_id: result.place_id,
              display_name: result.display_name,
              latitude,
              longitude,
            }]
          : [];
      });
      setSearchResults(mappedResults);
      if (mappedResults.length === 0) setAddressStatus('No places found. Try a more specific search.');
      else setAddressStatus('');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setAddressStatus('Place search failed. Please try again.');
    } finally {
      if (searchController.current === controller) setSearching(false);
    }
  }

  function handleCurrentLocation() {
    if (!navigator.geolocation) {
      setAddressStatus('Location is not available in this browser.');
      return;
    }
    setLocating(true);
    setAddressStatus('Getting your current location…');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        selectPoint({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        setLocating(false);
        setAddressStatus(error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied. You can still search or move the pin.'
          : 'Could not get your location. You can still search or move the pin.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  function handleMapWheel(event: ReactWheelEvent<HTMLDivElement>) {
    event.preventDefault();
    const now = Date.now();
    if (now - lastWheelZoomAt.current < 120) return;
    lastWheelZoomAt.current = now;
    const step = event.deltaY < 0 ? 1 : -1;
    setZoom((current) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, current + step)));
  }

  function retryFailedTiles() {
    setFailedTileKeys(new Set());
    setTileRetryVersion((current) => current + 1);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button, a, input, form')) return;
    const center = project(point, zoom);
    pointerRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      center,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    setDragOffset({ x: event.clientX - pointer.startX, y: event.clientY - pointer.startY });
  }

  function finishMapGesture(event: ReactPointerEvent<HTMLDivElement>) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    pointerRef.current = null;
    setDragging(false);
    const deltaX = event.clientX - pointer.startX;
    const deltaY = event.clientY - pointer.startY;
    const moved = Math.hypot(deltaX, deltaY) > 5;
    const nextPoint = moved
      ? unproject(pointer.center.x - deltaX, pointer.center.y - deltaY, zoom)
      : (() => {
          const bounds = event.currentTarget.getBoundingClientRect();
          return unproject(
            pointer.center.x + event.clientX - bounds.left - bounds.width / 2,
            pointer.center.y + event.clientY - bounds.top - bounds.height / 2,
            zoom,
          );
        })();
    selectPoint(nextPoint);
  }

  function cancelMapGesture(event: ReactPointerEvent<HTMLDivElement>) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    pointerRef.current = null;
    setDragging(false);
    setDragOffset({ x: 0, y: 0 });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!locationConfirmed || !hasPlacedPin) {
      setFormError('Place or move the pin and confirm its location before continuing.');
      return;
    }
    const cleanLabel = label.trim();
    if (!cleanLabel) {
      setFormError('Add a label for this address.');
      return;
    }
    const cleanPhoneNumber = sanitizePhPhone(phoneNumber);
    if (!isValidPhPhone(cleanPhoneNumber)) {
      setFormError('Enter a valid 11-digit Philippine mobile number starting with 09 (e.g., 09171234567).');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await onSave({
        id: createAddressId(),
        label: cleanLabel,
        address: selectedAddress || `${formatCoordinate(point.latitude)}, ${formatCoordinate(point.longitude)}`,
        latitude: point.latitude,
        longitude: point.longitude,
        phoneNumber: cleanPhoneNumber,
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to save this address. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function confirmLocation() {
    if (!hasPlacedPin) {
      setFormError('Place or move the pin and confirm its location before continuing.');
      return;
    }
    setFormError('');
    setLocationConfirmed(true);
    window.requestAnimationFrame(() => addressLabelInputRef.current?.focus());
  }

  const coordinateText = `${formatCoordinate(point.latitude)}, ${formatCoordinate(point.longitude)}`;
  const failedVisibleTileCount = tiles.reduce(
    (count, tile) => count + Number(failedTileKeys.has(tile.key)),
    0,
  );

  return createPortal((
    <div className="fixed inset-0 z-[1000] isolate overflow-hidden bg-[#f4f7f9] text-[var(--ink-strong)]">
      <div
        ref={mapRef}
        role="application"
        aria-label={t('OpenStreetMap address picker. Drag the map or tap a location to place the pin.')}
        className={`absolute inset-0 z-0 touch-none select-none overflow-hidden bg-[#e9eef0] ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishMapGesture}
        onPointerCancel={cancelMapGesture}
        onWheel={handleMapWheel}
      >
        {tiles.map((tile) => (
          <img
            src={tile.url}
            alt=""
            draggable={false}
            loading="eager"
            decoding="async"
            referrerPolicy="origin"
            className="pointer-events-none absolute h-64 w-64 max-w-none"
            style={{ left: tile.left, top: tile.top }}
            key={`${tile.key}:${tileRetryVersion}`}
            onLoad={() => setFailedTileKeys((current) => {
              if (!current.has(tile.key)) return current;
              const next = new Set(current);
              next.delete(tile.key);
              return next;
            })}
            onError={() => setFailedTileKeys((current) => new Set(current).add(tile.key))}
          />
        ))}
      </div>

      {failedVisibleTileCount > 0 && tiles.length > 0 && (
        <div className="absolute left-1/2 top-[calc(50%+38px)] z-20 -translate-x-1/2 rounded-xl border border-black/5 bg-white/95 px-4 py-3 text-center shadow-lg">
          <p className="text-sm font-medium text-[var(--ink-strong)]">
            {t(failedVisibleTileCount === tiles.length ? 'Map tiles could not load.' : 'Some map tiles could not load.')}
          </p>
          <button
            type="button"
            onClick={retryFailedTiles}
            className="mt-2 text-sm font-semibold text-[#087da5] underline underline-offset-2"
          >
            {t('Retry map')}
          </button>
        </div>
      )}

      <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full drop-shadow-lg" aria-hidden="true">
        <MapPin size={52} fill="#0EA5E9" stroke="#ffffff" strokeWidth={1.7} />
      </div>

      <header className="absolute inset-x-0 top-0 z-30 px-3 pt-[calc(env(safe-area-inset-top)+12px)] sm:px-6">
        <div className="mx-auto flex max-w-7xl items-start gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('Back to addresses')}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-black/5 bg-white text-[var(--ink-strong)] shadow-lg transition-colors hover:bg-[var(--surface-soft)] sm:h-14 sm:w-14"
          >
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
          <div className="relative min-w-0 flex-1">
            <form onSubmit={handleSearch} className="flex h-12 items-center gap-3 rounded-full border border-black/5 bg-white px-4 shadow-lg sm:h-14 sm:px-6">
              <MapPin size={21} className="shrink-0 text-[#1683a2]" aria-hidden="true" />
              <label htmlFor="address-place-search" className="sr-only">{t('Search for a place')}</label>
              <input
                id="address-place-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Enter a location')}
                className="h-full min-w-0 flex-1 border-0 bg-transparent text-base text-[var(--ink-strong)] outline-none placeholder:text-[var(--ink-muted)] sm:text-lg"
              />
              <button
                type="submit"
                disabled={searching || !query.trim()}
                aria-label={t('Search')}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#38BDF8] text-[#063344] transition-colors hover:bg-[#0EA5E9] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Search size={17} aria-hidden="true" />
              </button>
            </form>

            {searchResults.length > 0 && (
              <ul className="absolute inset-x-0 top-full mt-2 max-h-[40vh] divide-y divide-[var(--line)] overflow-y-auto rounded-2xl border border-black/5 bg-white shadow-xl" aria-label={t('Place search results')}>
                {searchResults.map((result) => (
                  <li key={result.place_id}>
                    <button
                      type="button"
                      onClick={() => selectPoint(result, result.display_name)}
                      className="w-full px-4 py-3 text-left text-sm leading-5 text-[var(--ink-strong)] transition-colors hover:bg-[var(--surface-soft)] sm:px-5"
                    >
                      {result.display_name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </header>

      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        className="absolute right-3 top-[calc(env(safe-area-inset-top)+74px)] z-20 rounded bg-white/90 px-2 py-1 text-[10px] text-[#31546b] underline shadow-sm sm:right-6"
      >
        © OpenStreetMap contributors
      </a>

      <div className="absolute right-3 top-[38%] z-20 flex -translate-y-1/2 flex-col items-end gap-3 sm:right-6 sm:top-1/2">
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setZoom((current) => Math.min(MAX_ZOOM, current + 1))}
            disabled={zoom >= MAX_ZOOM}
            aria-label={t('Zoom in')}
            className="grid h-11 w-11 place-items-center rounded-full border border-black/5 bg-white text-[var(--ink-strong)] shadow-lg transition-colors hover:bg-[var(--surface-soft)] disabled:opacity-40"
          >
            <Plus size={19} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((current) => Math.max(MIN_ZOOM, current - 1))}
            disabled={zoom <= MIN_ZOOM}
            aria-label={t('Zoom out')}
            className="grid h-11 w-11 place-items-center rounded-full border border-black/5 bg-white text-[var(--ink-strong)] shadow-lg transition-colors hover:bg-[var(--surface-soft)] disabled:opacity-40"
          >
            <Minus size={19} aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          onClick={handleCurrentLocation}
          disabled={locating}
          className="inline-flex h-12 items-center gap-2 rounded-full border border-black/5 bg-white px-4 text-sm font-semibold text-[var(--ink-strong)] shadow-lg transition-colors hover:bg-[var(--surface-soft)] disabled:opacity-55"
        >
          <span>{locating ? t('Locating…') : t('Your location')}</span>
          <LocateFixed size={20} aria-hidden="true" />
        </button>
      </div>

      <section className="absolute inset-x-0 bottom-0 z-30 mx-auto max-h-[58dvh] w-full max-w-[920px] overflow-y-auto rounded-t-[26px] border border-b-0 border-black/5 bg-white/95 px-5 pb-[calc(env(safe-area-inset-bottom)+18px)] pt-4 shadow-[0_-12px_44px_rgba(15,23,42,0.16)] backdrop-blur-md sm:px-8 sm:pt-5">
        <div className="mx-auto mb-4 h-1.5 w-14 rounded-full bg-[#cbd5dc]" aria-hidden="true" />
        <div className="flex items-start gap-3">
          <span className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#38BDF8]/20 text-[#087da5]">
            <MapPin size={21} fill="#38BDF8" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 aria-live="polite" className="break-words text-lg font-semibold leading-6 text-[var(--ink-strong)] sm:text-xl">
              {locationConfirmed ? selectedAddress || t('Confirmed location') : t('Choose address location')}
            </h1>
            {locationConfirmed && <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">{coordinateText}</p>}
          </div>
        </div>
        {!locationConfirmed ? (
          <div className="mt-3">
            <p className="text-sm text-[var(--ink-muted)]">
              {t('Move the map or search for a place until the pin marks the right location, then confirm it.')}
            </p>
            {addressStatus && <p className="mt-2 text-xs text-[var(--ink-muted)]" role="status">{t(addressStatus)}</p>}
            {formError && <p className="mt-2 text-xs font-medium text-[#A3003D]" role="alert">{t(formError)}</p>}
            <button
              type="button"
              onClick={confirmLocation}
              disabled={!hasPlacedPin}
              className="mt-3 flex h-12 w-full items-center justify-center rounded-full bg-[#38BDF8] px-5 text-base font-semibold text-[#063344] transition-colors hover:bg-[#0EA5E9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('Confirm location')}
            </button>
          </div>
        ) : (
          <>
            <p className="mt-3 text-sm text-[var(--ink-muted)]">
              {t('Location confirmed. Add a label and phone number for this address, then select it.')}
            </p>
            {addressStatus && <p className="mt-2 text-xs text-[var(--ink-muted)]" role="status">{t(addressStatus)}</p>}

            <form onSubmit={handleSave} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="customer-address-label" className="block text-sm font-semibold text-[var(--ink-strong)]">
                    {t('Save as')}
                  </label>
                  <input
                    ref={addressLabelInputRef}
                    id="customer-address-label"
                    type="text"
                    value={label}
                    maxLength={40}
                    required
                    onChange={(event) => setLabel(event.target.value)}
                    placeholder={t('Home, Work, or another label')}
                    className="h-12 w-full rounded-xl border border-[var(--line)] bg-[#f8fafb] px-4 text-sm text-[var(--ink-strong)] placeholder:text-[var(--ink-muted)] focus:border-[#1683a2] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="customer-address-phone" className="block text-sm font-semibold text-[var(--ink-strong)]">
                    {t('Phone number')}
                  </label>
                  <input
                    id="customer-address-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    value={phoneNumber}
                    maxLength={11}
                    required
                    aria-required="true"
                    onChange={(event) => {
                      setPhoneNumber(sanitizePhPhone(event.target.value));
                      setFormError('');
                    }}
                    placeholder="09XX XXX XXXX"
                    className="h-12 w-full rounded-xl border border-[var(--line)] bg-[#f8fafb] px-4 text-sm text-[var(--ink-strong)] placeholder:text-[var(--ink-muted)] focus:border-[#1683a2] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
                  />
                </div>
              </div>
              {formError && <p className="text-xs font-medium text-[#A3003D]" role="alert">{t(formError)}</p>}
              <button
                type="submit"
                disabled={saving}
                className="flex h-12 w-full items-center justify-center rounded-full bg-[#38BDF8] px-5 text-base font-semibold text-[#063344] transition-colors hover:bg-[#0EA5E9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2] disabled:cursor-wait disabled:opacity-65"
              >
                {t(saving ? 'Saving…' : 'Select')}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  ), document.body);
}
