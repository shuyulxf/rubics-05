import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import FlightSearch from './FlightSearch';
import FlightDetails from './FlightDetails';

// Fix the default marker icon issue in React-Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
	iconRetinaUrl:
		'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
	iconUrl:
		'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
	shadowUrl:
		'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

function WebSocketManager({ onMessage, onCollisionAlert }) {
	const [status, setStatus] = useState('connecting');
	const wsRef = useRef(null);
	const reconnectTimerRef = useRef(null);

	const connectWebSocket = useCallback(() => {
		const wsUrl = process.env.REACT_APP_WS_URL || 'ws://localhost:8080/ws';

		// Close existing socket if still open
		if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) {
			wsRef.current.close();
		}

		const ws = new WebSocket(wsUrl);
		wsRef.current = ws;

		ws.onopen = () => {
			setStatus('connected');
			if (reconnectTimerRef.current) {
				clearTimeout(reconnectTimerRef.current);
				reconnectTimerRef.current = null;
			}
		};

		ws.onmessage = (e) => {
			try {
				const message = JSON.parse(e.data);

				// Handle structured messages from the server
				if (
					message.type === 'flight_update' ||
					message.type === 'batch_update'
				) {
					if (message.flights && Array.isArray(message.flights)) {
						onMessage(message.flights);
					}
				} else if (message.type === 'collision_alert' && message.collision) {
					onCollisionAlert(message.collision);
				} else if (Array.isArray(message)) {
					// Fallback for direct array messages
					onMessage(message);
				} else if (message && typeof message.lat === 'number') {
					// Fallback for single flight object
					onMessage([message]);
				}
			} catch (err) {
				console.error('Error parsing WebSocket message:', err, e.data);
			}
		};

		ws.onerror = () => {
			setStatus('error');
		};

		ws.onclose = () => {
			setStatus('disconnected');
			// auto‑reconnect in 5s
			reconnectTimerRef.current = setTimeout(() => {
				setStatus('connecting');
				connectWebSocket();
			}, 5000);
		};

		// cleanup on unmount
		return () => {
			ws.close();
			if (reconnectTimerRef.current) {
				clearTimeout(reconnectTimerRef.current);
			}
		};
	}, [onMessage, onCollisionAlert]);

	useEffect(() => {
		const cleanup = connectWebSocket();
		return cleanup;
	}, [connectWebSocket]);

	return (
		<div className="connection-status">
			Status:{' '}
			{status === 'connected'
				? '🟢 Connected'
				: status === 'connecting'
					? '🟡 Connecting...'
					: status === 'error'
						? '🔴 Error'
						: '🔌 Disconnected'}
		</div>
	);
}

// Auto-center map when flights are visible
function MapController({ flights, focusedFlight }) {
	const map = useMap();
	const lastFitRef = useRef(0);
	const lastCountRef = useRef(0);

	useEffect(() => {
		if (focusedFlight) {
			// Focus on specific flight
			map.setView([focusedFlight.lat, focusedFlight.lon], 10);
			return;
		}
		if (flights.length > 0) {
			const now = Date.now();
			const shouldRefit =
				flights.length !== lastCountRef.current ||
				now - lastFitRef.current > 2000;
			if (!shouldRefit) {
				return;
			}
			lastCountRef.current = flights.length;
			lastFitRef.current = now;
			// Show all flights
			const bounds = flights.reduce((acc, flight) => {
				return acc.extend([flight.lat, flight.lon]);
			}, L.latLngBounds([]));

			if (bounds.isValid()) {
				map.fitBounds(bounds, { padding: [50, 50] });
			}
		}
	}, [focusedFlight, flights, map]);

	return null;
}

function CollisionAlert({ alert, onClose }) {
	if (!alert) return null;

	return (
		<div
			className="collision-alert"
			style={{
				position: 'fixed',
				top: '10px',
				right: '10px',
				background: '#ff4444',
				color: 'white',
				padding: '15px',
				borderRadius: '5px',
				maxWidth: '300px',
				zIndex: 1000,
				boxShadow: '0 4px 8px rgba(0,0,0,0.3)',
			}}
		>
			<div
				style={{
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
				}}
			>
				<h3 style={{ margin: '0 0 10px 0' }}>⚠️ COLLISION ALERT</h3>
				<button
					onClick={onClose}
					style={{
						background: 'none',
						border: 'none',
						color: 'white',
						fontSize: '18px',
						cursor: 'pointer',
					}}
				>
					×
				</button>
			</div>
			<p>
				<strong>Aircraft A:</strong>{' '}
				{alert.flight_a.callsign || alert.flight_a.icao24}
			</p>
			<p>
				<strong>Aircraft B:</strong>{' '}
				{alert.flight_b.callsign || alert.flight_b.icao24}
			</p>
			<p>
				<strong>Distance:</strong> {alert.distance_nm.toFixed(2)} nm
			</p>
			<p>
				<strong>Altitude Difference:</strong>{' '}
				{alert.altitude_diff_ft.toFixed(0)} ft
			</p>
		</div>
	);
}

function FlightSidebar({
	flights,
	onFlightSelect,
	onClearSelection,
	focusedFlight,
}) {
	const [searchTerm, setSearchTerm] = useState('');
	const [filteredFlights, setFilteredFlights] = useState(flights);

	useEffect(() => {
		if (searchTerm) {
			const filtered = flights.filter(
				(flight) =>
					(flight.callsign &&
						flight.callsign.toLowerCase().includes(searchTerm.toLowerCase())) ||
					flight.icao24.toLowerCase().includes(searchTerm.toLowerCase()) ||
					(flight.origin_country &&
						flight.origin_country
							.toLowerCase()
							.includes(searchTerm.toLowerCase())),
			);
			setFilteredFlights(filtered);
		} else {
			setFilteredFlights(flights);
		}
	}, [searchTerm, flights]);

	const handleFlightClick = (flight) => {
		onFlightSelect(flight);
	};

	return (
		<div
			style={{
				position: 'fixed',
				right: '0',
				top: '0',
				width: '350px',
				height: '100vh',
				backgroundColor: 'white',
				boxShadow: '-2px 0 10px rgba(0,0,0,0.1)',
				display: 'flex',
				flexDirection: 'column',
				zIndex: 1000,
			}}
		>
			{/* Header */}
			<div
				style={{
					padding: '20px',
					borderBottom: '1px solid #eee',
					backgroundColor: '#f8f9fa',
				}}
			>
				<h3 style={{ margin: '0 0 10px 0' }}>Flight Tracker</h3>
				<div style={{ fontSize: '14px', color: '#666' }}>
					{focusedFlight
						? `Showing: ${focusedFlight.callsign || focusedFlight.icao24}`
						: `${flights.length} flights tracked`}
				</div>
			</div>

			{/* Search */}
			<div style={{ padding: '15px', borderBottom: '1px solid #eee' }}>
				<input
					type="text"
					placeholder="Search by callsign, ICAO24, or country..."
					value={searchTerm}
					onChange={(e) => setSearchTerm(e.target.value)}
					style={{
						width: '100%',
						padding: '8px 12px',
						border: '1px solid #ddd',
						borderRadius: '4px',
						fontSize: '14px',
					}}
				/>
				{focusedFlight && (
					<button
						onClick={onClearSelection}
						style={{
							marginTop: '10px',
							width: '100%',
							padding: '8px',
							backgroundColor: '#6c757d',
							color: 'white',
							border: 'none',
							borderRadius: '4px',
							cursor: 'pointer',
						}}
					>
						Show All Flights
					</button>
				)}
			</div>

			{/* Flight List */}
			<div
				style={{
					flex: 1,
					overflowY: 'auto',
					padding: '10px',
				}}
			>
				{filteredFlights.map((flight) => (
					<div
						key={flight.icao24}
						onClick={() => handleFlightClick(flight)}
						style={{
							padding: '12px',
							margin: '5px 0',
							border: '1px solid #eee',
							borderRadius: '6px',
							cursor: 'pointer',
							backgroundColor:
								focusedFlight?.icao24 === flight.icao24 ? '#e3f2fd' : 'white',
							transition: 'all 0.2s',
						}}
						onMouseEnter={(e) => {
							if (focusedFlight?.icao24 !== flight.icao24) {
								e.target.style.backgroundColor = '#f5f5f5';
							}
						}}
						onMouseLeave={(e) => {
							if (focusedFlight?.icao24 !== flight.icao24) {
								e.target.style.backgroundColor = 'white';
							}
						}}
					>
						<div style={{ fontWeight: 'bold', fontSize: '14px' }}>
							{flight.callsign || flight.icao24}
						</div>
						<div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
							{flight.origin_country || 'Unknown'}
						</div>
						<div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>
							{flight.lat.toFixed(3)}, {flight.lon.toFixed(3)} •{' '}
							{Math.round(flight.alt_m * 3.28084)}ft
						</div>
					</div>
				))}

				{filteredFlights.length === 0 && searchTerm && (
					<div
						style={{
							textAlign: 'center',
							color: '#666',
							marginTop: '50px',
							fontSize: '14px',
						}}
					>
						No flights found matching "{searchTerm}"
					</div>
				)}
			</div>
		</div>
	);
}

export default function FlightMap() {
	const [flights, setFlights] = useState([]);
	const [lastUpdate, setLastUpdate] = useState(null);
	const [collisionAlert, setCollisionAlert] = useState(null);
	const [focusedFlight, setFocusedFlight] = useState(null);
	const [selectedFlightDetails, setSelectedFlightDetails] = useState(null);
	const [showSearch, setShowSearch] = useState(false);
	const flightsMapRef = useRef(new Map());
	const pendingUpdatesRef = useRef([]);
	const rafRef = useRef(null);
	const iconCacheRef = useRef(new Map());

	const handleSearchedFlightSelect = (flightDetails) => {
		setSelectedFlightDetails(flightDetails);
		setShowSearch(false);

		// If we have live tracking data for this flight, focus on it
		const liveFlightData = flights.find(
			(f) =>
				f.callsign === flightDetails.flight_number ||
				f.icao24 === flightDetails.icao24,
		);

		if (liveFlightData) {
			setFocusedFlight(liveFlightData);
		}
	};

	const handleCloseFlightDetails = () => {
		setSelectedFlightDetails(null);
	};

	const handleFlightSelect = (flight) => {
		setFocusedFlight(flight);
	};

	const handleClearSelection = () => {
		setFocusedFlight(null);
	};

	const handleFlightUpdate = (flightUpdates) => {
		if (!flightUpdates || flightUpdates.length === 0) return;
		pendingUpdatesRef.current.push(...flightUpdates);
		if (rafRef.current) return;
		rafRef.current = requestAnimationFrame(() => {
			const now = Date.now();
			const updates = pendingUpdatesRef.current;
			pendingUpdatesRef.current = [];
			const flightMap = flightsMapRef.current;
			updates.forEach((update) => {
				if (!update || !update.icao24) return;
				flightMap.set(update.icao24, {
					...update,
					lastSeen: now,
				});
			});
			setFlights(Array.from(flightMap.values()));
			setLastUpdate(new Date().toLocaleTimeString());
			rafRef.current = null;
		});
	};

	const handleCollisionAlert = (alert) => {
		setCollisionAlert(alert);

		// Auto-hide alert after 10 seconds
		setTimeout(() => {
			setCollisionAlert(null);
		}, 10000);
	};

	// Clean up stale flights (not seen in 3 minutes)
	useEffect(() => {
		const STALE_FLIGHT_MS = 3 * 60 * 1000; // 3 minutes

		const cleanup = setInterval(() => {
			const now = Date.now();
			const flightMap = flightsMapRef.current;
			const activeFlight = [];
			let removedFocused = false;
			flightMap.forEach((flight, key) => {
				if (now - flight.lastSeen < STALE_FLIGHT_MS) {
					activeFlight.push(flight);
				} else {
					if (focusedFlight && focusedFlight.icao24 === key) {
						removedFocused = true;
					}
					flightMap.delete(key);
				}
			});
			if (removedFocused) {
				setFocusedFlight(null);
			}
			setFlights(activeFlight);
		}, 30000); // Run every 30 seconds

		return () => clearInterval(cleanup);
	}, [focusedFlight]);

	useEffect(() => {
		return () => {
			if (rafRef.current) {
				cancelAnimationFrame(rafRef.current);
			}
		};
	}, []);

	const getPlaneIcon = (heading = 0) => {
		const bucket = Math.round(heading / 5) * 5;
		const cache = iconCacheRef.current;
		if (cache.has(bucket)) return cache.get(bucket);
		const icon = L.divIcon({
			className: 'plane-icon',
			html: `<div style="transform: rotate(${bucket}deg)">✈️</div>`,
			iconSize: [24, 24],
			iconAnchor: [12, 12],
		});
		cache.set(bucket, icon);
		return icon;
	};

	const validDisplayedFlights = useMemo(() => {
		const source = focusedFlight ? [focusedFlight] : flights;
		return source.filter(
			(flight) =>
				typeof flight.lat === 'number' &&
				typeof flight.lon === 'number' &&
				flight.lat !== 0 &&
				flight.lon !== 0,
		);
	}, [focusedFlight, flights]);

	return (
		<div className="flight-tracker">
			<WebSocketManager
				onMessage={handleFlightUpdate}
				onCollisionAlert={handleCollisionAlert}
			/>

			{/* Search Toggle Button */}
			<button
				onClick={() => setShowSearch(!showSearch)}
				style={{
					position: 'fixed',
					top: '10px',
					right: showSearch ? '370px' : '10px',
					zIndex: 1001,
					padding: '10px 15px',
					backgroundColor: '#007bff',
					color: 'white',
					border: 'none',
					borderRadius: '5px',
					cursor: 'pointer',
					transition: 'right 0.3s ease',
				}}
			>
				{showSearch ? 'Close Search' : 'Search Flights'}
			</button>

			{showSearch && (
				<FlightSearch
					onFlightSelect={handleSearchedFlightSelect}
					onClose={() => setShowSearch(false)}
				/>
			)}

			<FlightSidebar
				flights={flights}
				onFlightSelect={handleFlightSelect}
				onClearSelection={handleClearSelection}
				focusedFlight={focusedFlight}
			/>

			{selectedFlightDetails && (
				<FlightDetails
					flightDetails={selectedFlightDetails}
					onClose={handleCloseFlightDetails}
				/>
			)}

			<CollisionAlert
				alert={collisionAlert}
				onClose={() => setCollisionAlert(null)}
			/>

			<div
				className="flight-stats"
				style={{
					position: 'fixed',
					top: '10px',
					left: '10px',
					background: 'rgba(255,255,255,0.9)',
					padding: '10px',
					borderRadius: '5px',
					zIndex: 1000,
				}}
			>
				<div>
					{focusedFlight
						? `Showing: ${focusedFlight.callsign || focusedFlight.icao24}`
						: `Tracking ${flights.length} aircraft`}
				</div>
				{lastUpdate && <div>Last update: {lastUpdate}</div>}
			</div>

			<MapContainer
				center={[39.5, -98.35]}
				zoom={4}
				preferCanvas={true}
				style={{ height: '100vh', width: 'calc(100vw - 350px)' }}
			>
				<TileLayer
					attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
					url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
				/>

				{validDisplayedFlights.map((flight) => (
					<Marker
						key={flight.icao24}
						position={[flight.lat, flight.lon]}
						icon={getPlaneIcon(flight.heading || 0)}
					>
						{focusedFlight?.icao24 === flight.icao24 && (
							<Popup>
								<strong>{flight.callsign || flight.icao24}</strong>
								<br />
								Origin: {flight.origin_country || 'Unknown'}
								<br />
								<span>
									Coordinates: {flight.lat.toFixed(4)}, {flight.lon.toFixed(4)}
									<br />
								</span>
								Altitude: {Math.round(flight.alt_m)} m (
								{Math.round(flight.alt_m * 3.28084)} ft)
								<br />
								{flight.velocity &&
									`Speed: ${Math.round(flight.velocity)} m/s (${Math.round(flight.velocity * 1.94384)} knots)`}
								<br />
								{flight.heading && `Heading: ${Math.round(flight.heading)}°`}
								<br />
								<em>
									Last updated:{' '}
									{(() => {
										const secondsAgo = Math.floor(
											(Date.now() - flight.lastSeen) / 1000,
										);
										return secondsAgo < 60
											? `${secondsAgo} seconds ago`
											: `${Math.floor(secondsAgo / 60)} minute(s) ago`;
									})()}
								</em>
							</Popup>
						)}
					</Marker>
				))}

				<MapController
					flights={flights}
					focusedFlight={focusedFlight}
				/>
			</MapContainer>
		</div>
	);
}
