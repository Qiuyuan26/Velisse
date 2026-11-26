import { useEffect, useRef, useState } from "react";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import type { DeliveryLocation, MarketplaceOrder } from "./marketplaceTypes";

type RiderMapLibraries = [google.maps.MapsLibrary, google.maps.MarkerLibrary, google.maps.CoreLibrary];
type Address = MarketplaceOrder["deliveryAddress"];

let mapsLibrary: Promise<RiderMapLibraries> | undefined;

function loadGoogleMaps() {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
  if (!key) return Promise.reject(new Error("Set VITE_GOOGLE_MAPS_API_KEY to show the live delivery map."));
  if (!mapsLibrary) {
    setOptions({ key, v: "weekly" });
    mapsLibrary = Promise.all([
      importLibrary("maps") as Promise<google.maps.MapsLibrary>,
      importLibrary("marker") as Promise<google.maps.MarkerLibrary>,
      importLibrary("core") as Promise<google.maps.CoreLibrary>,
    ]);
  }
  return mapsLibrary;
}

const orderSteps = [
  "placed",
  "confirmed",
  "ready_for_pickup",
  "picked_up",
  "in_transit",
  "delivered",
];

function distanceMeters(a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = radians(b.lat - a.lat);
  const longitudeDelta = radians(b.lng - a.lng);
  const value = Math.sin(latitudeDelta / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function LocationMap({ locations, status, deliveryAddress }: { locations: DeliveryLocation[]; status: string; deliveryAddress: Address }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const trailLine = useRef<google.maps.Polyline | null>(null);
  const plannedLine = useRef<google.maps.Polyline | null>(null);
  const riderMarker = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const buyerMarker = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const animationFrame = useRef<number | null>(null);
  const lastAnimatedPoint = useRef<google.maps.LatLngLiteral | null>(null);
  const routeOrigin = useRef<google.maps.LatLngLiteral | null>(null);
  const geocodedAddress = useRef<{ address: string; point: google.maps.LatLngLiteral } | null>(null);
  const failedGeocodeAddress = useRef("");
  const routeRetryAfter = useRef(0);
  const [mapError, setMapError] = useState("");
  const [routeSummary, setRouteSummary] = useState("");
  const latest = locations[locations.length - 1];
  const trail = locations.map(({ latitude, longitude }) => ({ lat: latitude, lng: longitude }));
  const routeKey = trail.map(({ lat, lng }) => `${lat},${lng}`).join(";");
  const addressKey = [deliveryAddress.addressLine, deliveryAddress.city, deliveryAddress.region, deliveryAddress.postalCode].join(", ");

  useEffect(() => {
    if (!latest) return;
    let active = true;
    setMapError("");

    loadGoogleMaps()
      .then(async ([{ Map, Polyline }, { AdvancedMarkerElement, PinElement }, { LatLngBounds }]) => {
        if (!active || !mapElement.current) return;
        const center = { lat: latest.latitude, lng: latest.longitude };
        if (geocodedAddress.current && geocodedAddress.current.address !== addressKey) {
          geocodedAddress.current = null;
          routeOrigin.current = null;
          plannedLine.current?.setMap(null);
          plannedLine.current = null;
        }

        if (!map.current) {
          map.current = new Map(mapElement.current, {
            center,
            zoom: 15,
            mapId: "DEMO_MAP_ID",
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
          });
        }

        if (!trailLine.current) {
          trailLine.current = new Polyline({
            map: map.current,
            path: trail,
            strokeColor: "#d58ba2",
            strokeOpacity: 0.9,
            strokeWeight: 4,
          });
        } else {
          trailLine.current.setPath(trail);
        }

        if (!riderMarker.current) {
          const riderPin = new PinElement({ background: "#b44f70", borderColor: "#ffffff", glyphColor: "#ffffff", glyphText: "R", scale: 1.25 });
          riderPin.element.classList.add("rider-map-pin");
          riderMarker.current = new AdvancedMarkerElement({
            map: map.current,
            position: center,
            title: "Delivery rider's live location",
            content: riderPin.element,
            zIndex: 3,
          });
          lastAnimatedPoint.current = center;
        } else {
          const from = lastAnimatedPoint.current || center;
          if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current);
          const startedAt = performance.now();
          const animate = (now: number) => {
            if (!active || !riderMarker.current) return;
            const progress = Math.min(1, (now - startedAt) / 1100);
            const eased = 1 - (1 - progress) ** 3;
            riderMarker.current.position = {
              lat: from.lat + (center.lat - from.lat) * eased,
              lng: from.lng + (center.lng - from.lng) * eased,
            };
            if (progress < 1) animationFrame.current = requestAnimationFrame(animate);
            else { animationFrame.current = null; lastAnimatedPoint.current = center; }
          };
          animationFrame.current = requestAnimationFrame(animate);
        }

        let destinationPoint = geocodedAddress.current?.address === addressKey ? geocodedAddress.current.point : null;
        if (!destinationPoint) {
          if (failedGeocodeAddress.current === addressKey) {
            setMapError("Enable the Google Geocoding API for this Maps key to show the buyer's address pin.");
            return;
          }
          let geocoded: google.maps.GeocoderResponse;
          try {
            const { Geocoder } = await importLibrary("geocoding") as google.maps.GeocodingLibrary;
            geocoded = await new Geocoder().geocode({ address: `${addressKey}, Philippines`, region: "PH" });
          } catch {
            failedGeocodeAddress.current = addressKey;
            setMapError("Enable the Google Geocoding API for this Maps key to show the buyer's address pin.");
            return;
          }
          if (!active) return;
          const result = geocoded.results[0]?.geometry.location;
          if (!result) {
            failedGeocodeAddress.current = addressKey;
            setMapError("Google Maps could not find the buyer's address. Check the delivery address and try again.");
            return;
          }
          destinationPoint = { lat: result.lat(), lng: result.lng() };
          geocodedAddress.current = { address: addressKey, point: destinationPoint };
        }

        if (!buyerMarker.current) {
          const homePin = new PinElement({ background: "#536b8c", borderColor: "#ffffff", glyphColor: "#ffffff", glyphText: "H", scale: 1.1 });
          buyerMarker.current = new AdvancedMarkerElement({ map: map.current, position: destinationPoint, title: "Buyer's delivery address", content: homePin.element, zIndex: 2 });
        } else {
          buyerMarker.current.position = destinationPoint;
        }

        if ((!routeOrigin.current || distanceMeters(center, routeOrigin.current) > 1200) && Date.now() >= routeRetryAfter.current) {
          try {
            const { Route } = await importLibrary("routes") as google.maps.RoutesLibrary;
            const { routes } = await Route.computeRoutes({
              origin: center,
              destination: destinationPoint,
              travelMode: "DRIVING",
              fields: ["path", "distanceMeters", "durationMillis"],
            });
            if (!active) return;
            const plannedRoute = routes?.[0];
            if (!plannedRoute?.path?.length) throw new Error("No road route was returned for this address.");
            plannedLine.current?.setMap(null);
            const plannedPath = plannedRoute.path.map((point) => ({ lat: point.lat, lng: point.lng }));
            plannedLine.current = new Polyline({ map: map.current, path: plannedPath, strokeColor: "#a94f6d", strokeOpacity: 0.78, strokeWeight: 5 });
            routeOrigin.current = center;
            const bounds = new LatLngBounds();
            plannedPath.forEach((point) => bounds.extend(point));
            map.current.fitBounds(bounds, 54);
            const distanceKm = (plannedRoute.distanceMeters || 0) / 1000;
            const minutes = Math.max(1, Math.round((plannedRoute.durationMillis || 0) / 60000));
            setRouteSummary(`${distanceKm.toFixed(1)} km · about ${minutes} min by road`);
          } catch (error) {
            routeRetryAfter.current = Date.now() + 5 * 60 * 1000;
            if (active) setMapError(error instanceof Error ? `Enable the Google Routes API for this Maps key to draw the road route. ${error.message}` : "Enable the Google Routes API to draw the road route.");
          }
        }
      })
      .catch((error: unknown) => {
        if (active) setMapError(error instanceof Error ? error.message : "Google Maps could not load the rider route.");
      });

    return () => { active = false; };
  }, [routeKey, latest?.latitude, latest?.longitude, addressKey, status]);

  useEffect(() => () => {
    if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current);
    trailLine.current?.setMap(null);
    plannedLine.current?.setMap(null);
    if (riderMarker.current) riderMarker.current.map = null;
    if (buyerMarker.current) buyerMarker.current.map = null;
  }, []);

  if (!latest) return (
    <p className="map-waiting" role="status">
      Live map appears after pickup when the delivery person shares their location.
    </p>
  );

  return (
    <div className="delivery-map">
      {mapError && <p className="map-error" role="alert">{mapError}</p>}
      <div className="google-map-canvas" ref={mapElement} role="application" aria-label="Live delivery map" />
      <div className="delivery-map-legend"><span><i className="legend-rider" /> Rider's live location</span><span><i className="legend-buyer" /> Buyer address</span>{routeSummary && <strong>{routeSummary}</strong>}</div>
      <small>Last location update: {new Date(latest.recordedAt).toLocaleString()} · Google Maps</small>
    </div>
  );
}

export function DeliveryProgress({
  status,
  statusHistory = [],
  locations = [],
  deliveryAddress,
}: {
  status: string;
  statusHistory?: NonNullable<import("./marketplaceTypes").MarketplaceOrder["statusHistory"]>;
  locations?: DeliveryLocation[];
  deliveryAddress: Address;
}) {
  const currentStep = orderSteps.indexOf(status);
  return (
    <section className="delivery-progress" aria-label="Delivery progress">
      <h3>Delivery progress</h3>
      {status === "cancelled" ? (
        <p className="cancelled-progress">This order was cancelled.</p>
      ) : (
        <ol className="progress-timeline">
          {orderSteps.map((step, index) => {
            const event = statusHistory.find((item) => item.status === step);
            return (
              <li className={index <= currentStep ? "complete" : ""} key={step}>
                <span>{step.replaceAll("_", " ")}</span>
                {event && <time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString()}</time>}
              </li>
            );
          })}
        </ol>
      )}
      <LocationMap locations={locations} status={status} deliveryAddress={deliveryAddress} />
    </section>
  );
}
