const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080';

const routeCache = new Map();
const numberCache = new Map();

/**
 * Search by route with caching.
 */
export const searchFlightsByRoute = async (fromAirport, toAirport) => {
  const key = `${fromAirport}-${toAirport}`;
  if (routeCache.has(key)) {
    return routeCache.get(key);
  }

  const response = await fetch(
    `${API_BASE_URL}/api/flights/search/route?from=${encodeURIComponent(fromAirport)}&to=${encodeURIComponent(toAirport)}`
  );
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  const data = await response.json();
  const flights = data.flights || [];
  routeCache.set(key, flights);
  return flights;
};

/**
 * Search by flight number with caching.
 */
export const searchFlightByNumber = async (flightNumber) => {
  if (numberCache.has(flightNumber)) {
    return numberCache.get(flightNumber);
  }

  const response = await fetch(
    `${API_BASE_URL}/api/flights/search/number?flight=${encodeURIComponent(flightNumber)}`
  );
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  const data = await response.json();
  const flight = data.flight || data;
  numberCache.set(flightNumber, flight);
  return flight;
};

// Helpers for suggestions / O(1) cache lookup:
export const getCachedFlightNumbers = () => Array.from(numberCache.keys());
export const getCachedFlight = (flightNumber) => numberCache.get(flightNumber);
