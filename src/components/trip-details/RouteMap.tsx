import "leaflet/dist/leaflet.css";
import { useEffect, useMemo } from "react";
import { differenceInDays } from "date-fns";
import { MapContainer, TileLayer, Marker, Polyline, ZoomControl, useMap } from "react-leaflet";
import L from "leaflet";

/** A numbered stop on a day's route, or (without `n`) a city on the whole trip. */
export type RoutePoint = { id: string; lat: number; lng: number; label: string; note?: string; n?: number };

interface RouteMapProps {
  points: RoutePoint[];
  selectedId?: string | null;
  /** Leave out for a still picture of the route. */
  onSelect?: (id: string) => void;
}

type City = { id: string; name: string; arrival: string; departure: string; lat?: number; lng?: number };

/** The trip's cities as route points, in travel order. */
// eslint-disable-next-line react-refresh/only-export-components
export const cityRoute = (cities: City[]): RoutePoint[] =>
  cities.flatMap((c, i) => {
    if (!c.lat || !c.lng || cities.findIndex((x) => x.name === c.name) !== i) return [];
    const n = differenceInDays(new Date(c.departure), new Date(c.arrival));
    return [{ id: c.id, lat: c.lat, lng: c.lng, label: c.name, note: n > 0 ? `${n} ${n === 1 ? "night" : "nights"}` : undefined }];
  });

// Built with textContent, not an HTML string: place names come from the AI and other members.
const markerIcon = (p: RoutePoint, on: boolean) => {
  const el = document.createElement("div");
  el.className = "route-marker";
  const pin = el.appendChild(document.createElement("span"));
  pin.className = `route-pin${p.n ? "" : " dot"}${on ? " on" : ""}`;
  pin.textContent = p.n ? String(p.n) : "";
  const label = el.appendChild(document.createElement("span"));
  label.className = `route-label${p.n ? "" : " sign"}`;
  label.textContent = p.label;
  if (p.note) label.appendChild(document.createElement("small")).textContent = p.note;
  const size = p.n ? 38 : 22;
  return L.divIcon({ className: "", html: el, iconSize: [size, size] });
};

// Labels take the first free side of their pin, else hide, so they never cover each other.
const SIDES = ["", "left", "below", "above"];
const placeLabels = (map: L.Map) => {
  const box = map.getContainer().getBoundingClientRect();
  const markers = [...map.getPane("markerPane")!.querySelectorAll<HTMLElement>(".route-marker")];
  const taken = markers.map((m) => m.firstElementChild!.getBoundingClientRect());
  markers.sort((a, b) => Number(!!b.querySelector(".on")) - Number(!!a.querySelector(".on")));
  for (const marker of markers) {
    const label = marker.lastElementChild!;
    const fits = () => {
      const r = label.getBoundingClientRect();
      return (
        r.left >= box.left && r.right <= box.right && r.top >= box.top &&
        taken.every((t) => r.right <= t.left || r.left >= t.right || r.bottom <= t.top || r.top >= t.bottom)
      );
    };
    const base = label.className.split(" ").filter((c) => c === "sign" || c === "route-label").join(" ");
    const side = SIDES.find((s) => {
      label.className = `${base} ${s}`;
      return fits();
    });
    if (side === undefined) label.className = `${base} off`;
    else taken.push(label.getBoundingClientRect());
  }
};

const Camera = ({ points, selectedId, live }: { points: RoutePoint[]; selectedId: string | null; live: boolean }) => {
  const map = useMap();

  // Refit only when the stops change, so a live update doesn't undo the user's own panning.
  const route = points.map((p) => `${p.id}:${p.lat},${p.lng}`).join();
  useEffect(() => {
    if (!points.length) return;
    const wide = map.getSize().x > 560;
    map.fitBounds(points.map((p): [number, number] => [p.lat, p.lng]), {
      // Room for the tabs above, the day strip below and the labels to the right.
      paddingTopLeft: wide ? [80, live ? 120 : 60] : [50, 70],
      paddingBottomRight: wide ? [170, live ? 170 : 60] : [110, 60],
      maxZoom: 14,
      animate: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, route]);

  useEffect(() => {
    const p = points.find((x) => x.id === selectedId);
    if (p && !map.getBounds().pad(-0.25).contains(p)) map.panTo(p);
    const place = () => placeLabels(map);
    place();
    map.on("zoomend moveend resize", place);
    return () => {
      map.off("zoomend moveend resize", place);
    };
  }, [map, points, selectedId]);

  return null;
};

const RouteMap = ({ points, selectedId = null, onSelect }: RouteMapProps) => {
  const live = !!onSelect;
  const line = points.map((p): [number, number] => [p.lat, p.lng]);
  const icons = useMemo(() => points.map((p) => markerIcon(p, p.id === selectedId)), [points, selectedId]);
  return (
    <MapContainer center={[22.6, 79]} zoom={5} zoomSnap={0.5} zoomControl={false} className="route-map h-full w-full"
      dragging={live} scrollWheelZoom={live} doubleClickZoom={live} touchZoom={live} keyboard={live}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {live && <ZoomControl position="topright" />}
      <Polyline positions={line} className="stroke-white" weight={13} interactive={false} />
      <Polyline positions={line} className="stroke-route" weight={6} interactive={false} />
      {points.map((p, i) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={icons[i]}
          zIndexOffset={p.id === selectedId ? 1000 : 0}
          interactive={live}
          eventHandlers={{ click: () => onSelect?.(p.id) }}
        />
      ))}
      <Camera points={points} selectedId={selectedId} live={live} />
    </MapContainer>
  );
};

export default RouteMap;
