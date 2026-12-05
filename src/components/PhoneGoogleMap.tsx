import { useCallback, useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Loader2, MapPin, Search, Star } from 'lucide-react';

interface FoundPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number | null;
  category?: string;
}

const DEFAULT_CENTER = { lat: 34.0195, lng: -118.4912 }; // Santa Monica / SoCal Coast

const QUICK_QUERIES = [
  { label: 'Beaches', query: 'beaches near Santa Monica' },
  { label: 'Coffee', query: 'coffee shops near Santa Monica' },
  { label: 'Hotels', query: 'oceanfront hotels near Santa Monica' },
  { label: 'Auto Shops', query: 'luxury car dealership near Santa Monica' },
];

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '');
  return /OverQuotaMapError|QuotaExceededError|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|429/i.test(msg);
}

function MapsInner() {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<FoundPlace[]>([]);
  const [selected, setSelected] = useState<FoundPlace | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (textQuery: string) => {
      if (!placesLib || !textQuery.trim()) return;
      setSearching(true);
      setError(null);
      setSelected(null);

      try {
        const center = map?.getCenter();
        const biasLat = center ? center.lat() : DEFAULT_CENTER.lat;
        const biasLng = center ? center.lng() : DEFAULT_CENTER.lng;

        const { places: results } = await placesLib.Place.searchByText({
          textQuery: textQuery.trim(),
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'primaryTypeDisplayName'],
          locationBias: {
            center: { lat: biasLat, lng: biasLng },
            radius: 12000,
          },
          maxResultCount: 8,
        });

        const mapped: FoundPlace[] = [];
        for (const p of results ?? []) {
          if (!p.location) continue;
          const lat = typeof p.location.lat === 'function' ? p.location.lat() : Number(p.location.lat);
          const lng = typeof p.location.lng === 'function' ? p.location.lng() : Number(p.location.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
          mapped.push({
            id: p.id || `${lat}_${lng}`,
            name: p.displayName || 'Unnamed Place',
            address: p.formattedAddress || '',
            lat,
            lng,
            rating: p.rating,
            category: p.primaryTypeDisplayName || undefined,
          });
        }

        setPlaces(mapped);
        if (mapped.length > 0 && map) {
          map.panTo({ lat: mapped[0].lat, lng: mapped[0].lng });
          map.setZoom(13);
        } else if (mapped.length === 0) {
          setError('No real-world places matched that search.');
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setError(err instanceof Error ? err.message : 'Unable to search places right now.');
      } finally {
        setSearching(false);
      }
    },
    [map, placesLib]
  );

  // Subtle initial nearby landmark lookup once Places library loads
  useEffect(() => {
    if (placesLib && places.length === 0 && !searching && !error) {
      void runSearch('Santa Monica Pier and coastal landmarks');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placesLib]);

  return (
    <div className="flex flex-col h-full">
      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
        className="p-2 bg-zinc-900 border-b border-zinc-800 space-y-1.5 shrink-0"
      >
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Google Maps..."
              className="w-full rounded-lg bg-zinc-950 border border-zinc-700/80 pl-8 pr-2.5 py-1.5 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
          </div>
          <button
            type="submit"
            disabled={searching || !placesLib}
            className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-[11px] font-semibold shrink-0"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Go'}
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {QUICK_QUERIES.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => {
                setQuery(q.label);
                void runSearch(q.query);
              }}
              className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-200 whitespace-nowrap shrink-0"
            >
              {q.label}
            </button>
          ))}
        </div>
      </form>

      {/* Interactive Google Map Canvas with explicit height */}
      <div className="relative flex-1 min-h-[210px] w-full bg-zinc-950">
        <GoogleMap
          style={{ width: '100%', height: '100%' }}
          defaultCenter={DEFAULT_CENTER}
          defaultZoom={12}
          mapId="DEMO_MAP_ID"
          gestureHandling="greedy"
          disableDefaultUI={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        >
          {places.map((p) => (
            <AdvancedMarker
              key={p.id}
              position={{ lat: p.lat, lng: p.lng }}
              title={p.name}
              onClick={() => setSelected(p)}
            >
              <Pin background="#f59e0b" borderColor="#78350f" glyphColor="#18181b" scale={0.9} />
            </AdvancedMarker>
          ))}

          {selected && (
            <InfoWindow
              position={{ lat: selected.lat, lng: selected.lng }}
              onCloseClick={() => setSelected(null)}
            >
              <div className="text-zinc-900 max-w-[180px] p-0.5">
                <div className="font-semibold text-xs leading-tight">{selected.name}</div>
                {selected.category && (
                  <div className="text-[10px] text-zinc-600 mt-0.5">{selected.category}</div>
                )}
                {selected.rating != null && (
                  <div className="flex items-center gap-0.5 text-[10px] text-amber-700 font-medium mt-0.5">
                    <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                    <span>{selected.rating.toFixed(1)}</span>
                  </div>
                )}
                {selected.address && (
                  <div className="text-[10px] text-zinc-500 mt-1 leading-snug">{selected.address}</div>
                )}
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>

      {/* Compact Results Drawer */}
      <div className="max-h-[116px] overflow-y-auto bg-zinc-950 border-t border-zinc-800 divide-y divide-zinc-800/80 shrink-0">
        {error && <div className="p-2 text-[11px] text-amber-400">{error}</div>}
        {!error && places.length === 0 && !searching && (
          <div className="p-2 text-[11px] text-zinc-500">Search real-world places to pin them on Google Maps.</div>
        )}
        {places.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setSelected(p);
              map?.panTo({ lat: p.lat, lng: p.lng });
              map?.setZoom(15);
            }}
            className="w-full px-2.5 py-1.5 text-left hover:bg-zinc-900 flex items-start gap-2 transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-zinc-100 truncate">{p.name}</div>
              <div className="text-[10px] text-zinc-400 truncate">{p.address || p.category}</div>
            </div>
            {p.rating != null && (
              <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">
                ★ {p.rating.toFixed(1)}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PhoneGoogleMap() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-4 text-center text-xs text-zinc-400 gap-2">
        <MapPin className="w-6 h-6 text-amber-400" />
        <p className="font-medium text-zinc-200">Google Maps Key Unavailable</p>
        <p className="text-[11px] text-zinc-400">
          Set VITE_GOOGLE_MAPS_API_KEY to load interactive Google Maps tiles.
        </p>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="en" region="US">
      <MapsInner />
    </APIProvider>
  );
}
