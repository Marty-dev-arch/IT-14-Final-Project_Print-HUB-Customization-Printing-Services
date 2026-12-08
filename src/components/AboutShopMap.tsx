import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { DuotoneMapPinIcon } from './DuotoneIcons';
import { useLanguage } from '../context/LanguageContext';
import { SHOP_DELIVERY_ORIGIN, SHOP_LOCATION } from '../data/services';
import { ShopRouteMap, type RouteCoordinate } from './ShopRouteMap';

interface OsrmStep {
  distance: number;
  name?: string;
  maneuver: {
    type: string;
    modifier?: string;
    exit?: number;
  };
}

interface DirectionsRoute {
  distance: number;
  duration: number;
  coordinates: RouteCoordinate[];
  steps: OsrmStep[];
  start: RouteCoordinate;
  destination: RouteCoordinate;
}

interface OsrmResponse {
  code: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: { coordinates?: number[][] };
    legs?: Array<{ steps?: OsrmStep[] }>;
  }>;
}

function formatDistance(meters: number) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function instructionForStep(step: OsrmStep) {
  const road = step.name ? ` onto ${step.name}` : '';
  const modifier = step.maneuver.modifier ? ` ${step.maneuver.modifier}` : '';
  switch (step.maneuver.type) {
    case 'depart': return 'Start';
    case 'arrive': return 'Arrive at RJ Print HUB';
    case 'turn': return `Turn${modifier}${road}`;
    case 'continue': return `Continue${step.name ? ` on ${step.name}` : ''}`;
    case 'new name': return `Continue${step.name ? ` on ${step.name}` : ''}`;
    case 'merge': return `Merge${modifier}${road}`;
    case 'roundabout':
    case 'rotary': return `At the roundabout, take exit ${step.maneuver.exit ?? ''}${road}`.trim();
    case 'fork': return `Keep${modifier}${road}`;
    case 'end of road': return `At the end of the road, turn${modifier}${road}`;
    default: return `${step.maneuver.type}${modifier}${road}`.trim();
  }
}

export function AboutShopMap() {
  const { t } = useLanguage();
  const { latitude, longitude } = SHOP_DELIVERY_ORIGIN;
  const destination: RouteCoordinate = [longitude, latitude];
  const bounds = [longitude - 0.018, latitude - 0.009, longitude + 0.018, latitude + 0.009].join(',');
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bounds)}&layer=mapnik`;
  const [route, setRoute] = useState<DirectionsRoute | null>(null);
  const [loadingDirections, setLoadingDirections] = useState(false);
  const [directionsError, setDirectionsError] = useState('');

  async function handleShowDirections() {
    if (!navigator.geolocation) {
      setDirectionsError(t('This browser does not support location access.'));
      return;
    }
    setLoadingDirections(true);
    setDirectionsError('');
    setRoute(null);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          maximumAge: 60_000,
          timeout: 20_000,
        });
      });
      const start: RouteCoordinate = [position.coords.longitude, position.coords.latitude];
      const url = `https://router.project-osrm.org/route/v1/driving/${start[0]},${start[1]};${destination[0]},${destination[1]}?overview=full&geometries=geojson&steps=true`;
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 25_000);
      let data: OsrmResponse;
      try {
        const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error('The routing service is unavailable. Please try again.');
        data = await response.json() as OsrmResponse;
      } finally {
        window.clearTimeout(timeout);
      }
      const selectedRoute = data.routes?.[0];
      const coordinates = selectedRoute?.geometry?.coordinates?.filter((point): point is RouteCoordinate =>
        Array.isArray(point) && typeof point[0] === 'number' && typeof point[1] === 'number',
      );
      if (data.code !== 'Ok' || !selectedRoute || !coordinates || coordinates.length < 2) {
        throw new Error('No driving route was found from your location to the shop.');
      }

      setRoute({
        distance: selectedRoute.distance,
        duration: selectedRoute.duration,
        coordinates,
        steps: selectedRoute.legs?.flatMap((leg) => leg.steps ?? []) ?? [],
        start,
        destination,
      });
    } catch (error) {
      const code = (error as GeolocationPositionError)?.code;
      if (code === 1) setDirectionsError(t('Location access was denied. Allow location access and try again.'));
      else if (code === 2) setDirectionsError(t('Your current location could not be determined. Try again where GPS reception is stronger.'));
      else if (code === 3) setDirectionsError(t('Location lookup took too long. Please try again.'));
      else if (error instanceof Error && error.name === 'AbortError') setDirectionsError(t('Route lookup took too long. Check your connection and try again.'));
      else if (error instanceof Error && error.message) setDirectionsError(t(error.message));
      else setDirectionsError(t('Unable to get directions right now. Please try again.'));
    } finally {
      setLoadingDirections(false);
    }
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-[24px] border border-[var(--line)] bg-white shadow-[0_18px_50px_rgba(27,54,68,0.10)]">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-[#087fa1]">
            <DuotoneMapPinIcon className="h-4 w-4" aria-hidden="true" />
            {t('Find our shop')}
          </p>
          <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[var(--ink-strong)]">
            {t('RJ Print HUB')}
          </h2>
          <p className="mt-1 max-w-md text-sm leading-5 text-[var(--ink-muted)]">{t(SHOP_LOCATION)}</p>
          <p className="mt-2 text-xs leading-5 text-[var(--ink-muted)]">{t('See the route from your current location without leaving this page.')}</p>
        </div>
        <button
          type="button"
          disabled={loadingDirections}
          onClick={() => void handleShowDirections()}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-[#0799bf] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#087fa1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf] disabled:cursor-wait disabled:opacity-70"
        >
          {loadingDirections ? t('Finding route…') : t('Show directions')}
          {loadingDirections
            ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            : <DuotoneMapPinIcon className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>

      <div className="border-t border-[var(--line)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-xs font-medium text-[var(--ink-muted)] sm:px-5">
          <span>{t('Route from your current location to RJ Print HUB.')}</span>
          <span>{t('Your location is shared with the routing service to calculate the route.')}</span>
        </div>

        {route ? (
          <>
            <div className="flex flex-wrap gap-x-5 gap-y-2 px-4 pb-3 text-sm font-semibold text-[var(--ink-strong)] sm:px-5">
              <span>{formatDistance(route.distance)}</span>
              <span>{Math.max(1, Math.round(route.duration / 60))} min drive</span>
              <span>{t('Driving directions')}</span>
            </div>
            <ShopRouteMap coordinates={route.coordinates} start={route.start} destination={route.destination} />
            <ol className="max-h-64 space-y-1 overflow-y-auto px-4 py-3 sm:px-5 sm:py-4" aria-label={t('Driving directions')}>
              {route.steps.map((step, index) => (
                <li key={`${index}-${step.maneuver.type}`} className="flex min-h-9 items-start gap-3 rounded-lg px-2 py-1.5 text-sm leading-5 text-[var(--ink-strong)]">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#E7F5F9] text-[10px] font-bold text-[#087fa1]">{index + 1}</span>
                  <span className="min-w-0 flex-1">{t(instructionForStep(step))}</span>
                  <span className="shrink-0 text-xs tabular-nums text-[var(--ink-muted)]">{formatDistance(step.distance)}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <div className="relative isolate h-[18rem] overflow-hidden bg-[#F2F6F6] sm:h-[21rem] lg:h-[23rem]">
            <iframe
              title={t('Map showing the RJ Print HUB shop in Andili, Mawab')}
              src={mapUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0 h-full w-full border-0"
            />
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-[92%] flex-col items-center">
              <span className="mb-2 max-w-[min(15rem,75vw)] truncate rounded-lg border border-[#D9E4E7] bg-white px-3 py-2 text-xs font-semibold text-[#263943] shadow-lg sm:text-sm">
                {t('RJ Print HUB')}
              </span>
              <span className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-white bg-[#0799bf] text-white shadow-[0_4px_14px_rgba(8,127,161,0.35)]">
                <DuotoneMapPinIcon className="h-6 w-6" aria-hidden="true" />
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 text-xs leading-5 text-[var(--ink-muted)]">
            <DuotoneMapPinIcon className="h-4 w-4 shrink-0 text-[#087fa1]" aria-hidden="true" />
            <span>{t('Located in Andili, Mawab, Davao de Oro.')}</span>
          </div>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="shrink-0 text-[10px] text-[#52636B] underline decoration-[#9AAAB0] underline-offset-2">
            © OpenStreetMap
          </a>
        </div>
        {directionsError && <p className="border-t border-[#F1D0C7] bg-[#FFF7F4] px-4 py-3 text-sm leading-5 text-[#A43A2B] sm:px-5" role="alert">{directionsError}</p>}
      </div>
    </section>
  );
}
