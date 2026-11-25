import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap } from "react-leaflet";
import type { DeliveryLocation } from "./marketplaceTypes";
import "leaflet/dist/leaflet.css";

const orderSteps = [
  "placed",
  "confirmed",
  "ready_for_pickup",
  "picked_up",
  "in_transit",
  "delivered",
];

function RecenterMap({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, Math.max(map.getZoom(), 14));
  }, [center, map]);
  return null;
}

function LocationMap({ locations, status }: { locations: DeliveryLocation[]; status: string }) {
  const latest = locations[locations.length - 1];
  if (!latest) return (
    <p className="map-waiting" role="status">
      Live map appears after pickup when the delivery person shares their location.
    </p>
  );
  const center: [number, number] = [latest.latitude, latest.longitude];
  const route: [number, number][] = locations.map((point) => [point.latitude, point.longitude]);

  return (
    <div className="delivery-map">
      <MapContainer center={center} zoom={14} scrollWheelZoom={false} aria-label="Live delivery map">
        <RecenterMap center={center} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {route.length > 1 && <Polyline positions={route} pathOptions={{ color: "#b7667e", weight: 5 }} />}
        <CircleMarker
          center={center}
          radius={9}
          pathOptions={{ color: "#7d3f55", fillColor: status === "delivered" ? "#4c8b69" : "#df7c9a", fillOpacity: 0.9 }}
        />
      </MapContainer>
      <small>Last location update: {new Date(latest.recordedAt).toLocaleString()} · © OpenStreetMap contributors</small>
    </div>
  );
}

export function DeliveryProgress({
  status,
  statusHistory = [],
  locations = [],
}: {
  status: string;
  statusHistory?: NonNullable<import("./marketplaceTypes").MarketplaceOrder["statusHistory"]>;
  locations?: DeliveryLocation[];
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
      <LocationMap locations={locations} status={status} />
    </section>
  );
}
