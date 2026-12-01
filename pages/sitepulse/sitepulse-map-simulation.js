const START = [1.372119, 103.853072];
const END = [1.3521, 103.8198];
const DURATION_MS = 60000;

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
        L.polyline([START, END], { color: '#b3dfff', opacity: 0.8, weight: 4 }).addTo(layers);
        travelled = L.polyline([START, START], { color: '#146eff', opacity: 1, weight: 7 }).addTo(layers);
        L.marker(START).addTo(layers).bindPopup('<strong>Start</strong><br>Latitude: 1.372119<br>Longitude: 103.853072');
        L.marker(END).addTo(layers).bindPopup('<strong>End</strong><br>Latitude: 1.3521<br>Longitude: 103.8198');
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
        map.fitBounds([START, END], { ...fitOptions, animate: false });
    }

    function update(time) {
        if (!running) return false;
        if (lastTime !== undefined) elapsed += Math.max(0, Math.min(time - lastTime, 100));
        lastTime = time;
        const progress = Math.min(elapsed / DURATION_MS, 1);
        const position = START.map((value, index) => value + (END[index] - value) * progress);
        vehicle.setLatLng(position);
        travelled.setLatLngs([START, position]);
        if (progress === 1) {
            running = false;
            return true;
        }
        return false;
    }

    return { start, stop, update, get running() { return running; } };
}
