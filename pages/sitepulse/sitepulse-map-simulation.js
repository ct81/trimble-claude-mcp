import { ROAD_ROUTE } from './sitepulse-map-route.js';

const START = [1.372119, 103.853072];
const END = [1.3521, 103.8198];
const DURATION_MS = 60000;
const ROUTE = [START, ...ROAD_ROUTE];
const ROAD_END = ROAD_ROUTE[ROAD_ROUTE.length - 1];

function distance([lat1, lng1], [lat2, lng2]) {
    const radians = Math.PI / 180;
    const dLat = (lat2 - lat1) * radians, dLng = (lng2 - lng1) * radians;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin(dLng / 2) ** 2;
    return 12742000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

const cumulativeDistances = ROUTE.map((point, index) =>
    index ? distance(ROUTE[index - 1], point) : 0
);
for (let i = 1; i < cumulativeDistances.length; i++) cumulativeDistances[i] += cumulativeDistances[i - 1];
const totalDistance = cumulativeDistances[cumulativeDistances.length - 1];

export function createMapSimulation(L) {
    let map, layers, vehicle, travelled, lastTime, elapsed = 0, running = false;

    function stop() {
        running = false;
        if (layers) map.removeLayer(layers);
        map = layers = vehicle = travelled = undefined;
        lastTime = undefined;
    }

    function start(leafletMap, fitOptions = { padding: [70, 70] }) {
        stop();
        map = leafletMap;
        layers = L.layerGroup().addTo(map);
        L.polyline(ROAD_ROUTE, { color: '#b3dfff', opacity: 0.8, weight: 4 }).addTo(layers);
        const connectorStyle = { color: '#fff', opacity: 0.8, weight: 3, dashArray: '6 8' };
        L.polyline([START, ROAD_ROUTE[0]], connectorStyle).addTo(layers);
        L.polyline([ROAD_END, END], connectorStyle).addTo(layers);
        travelled = L.polyline([START, START], { color: '#146eff', opacity: 1, weight: 7 }).addTo(layers);
        L.marker(START).addTo(layers).bindPopup('<strong>Start</strong><br>Latitude: 1.372119<br>Longitude: 103.853072<br>Dashed line connects the pin to the road.');
        L.marker(END).addTo(layers).bindPopup('<strong>End</strong><br>Latitude: 1.3521<br>Longitude: 103.8198<br>The vehicle stops at the nearest mapped road, approximately 567 m away.');
        L.circleMarker(ROAD_END, { radius: 5, color: '#fff', fillColor: '#146eff', fillOpacity: 1, weight: 2 })
            .addTo(layers).bindPopup('<strong>Vehicle stop</strong><br>Nearest mapped road to the end pin.');
        vehicle = L.marker(START, {
            icon: L.divIcon({
                className: 'map-simulation-vehicle',
                html: '<span aria-hidden="true">🚙</span>',
                iconSize: [32, 32], iconAnchor: [16, 16]
            }),
            interactive: false,
            title: 'Simulation vehicle'
        }).addTo(layers);
        elapsed = 0;
        lastTime = undefined;
        running = true;
        map.fitBounds([...ROUTE, END], { ...fitOptions, animate: false });
    }

    function update(time) {
        if (!running) return false;
        if (lastTime !== undefined) elapsed += Math.max(0, Math.min(time - lastTime, 100));
        lastTime = time;
        const progress = Math.min(elapsed / DURATION_MS, 1);
        const travelledDistance = totalDistance * progress;
        let segment = 1;
        while (segment < ROUTE.length - 1 && cumulativeDistances[segment] < travelledDistance) segment++;
        const segmentLength = cumulativeDistances[segment] - cumulativeDistances[segment - 1];
        const fraction = segmentLength ? (travelledDistance - cumulativeDistances[segment - 1]) / segmentLength : 0;
        const position = ROUTE[segment - 1].map((value, index) => value + (ROUTE[segment][index] - value) * fraction);
        vehicle.setLatLng(position);
        travelled.setLatLngs([...ROUTE.slice(0, segment), position]);
        if (progress === 1) {
            running = false;
            return true;
        }
        return false;
    }

    return {
        start, stop, update,
        get running() { return running; },
        get visible() { return Boolean(layers); }
    };
}
