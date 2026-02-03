import React, { useState, useEffect, useMemo } from 'react';

function FlightSidebar({ flights, onFlightSelect, onClearSelection, focusedFlight }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredFlights, setFilteredFlights] = useState(flights);

  // Build an index for O(1) exact lookups
  const flightIndex = useMemo(() => {
    const idx = {};
    flights.forEach(f => {
      if (f.callsign) idx[f.callsign.toLowerCase()] = f;
      idx[f.icao24.toLowerCase()] = f;
    });
    return idx;
  }, [flights]);

  useEffect(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) {
      setFilteredFlights(flights);
      return;
    }

    // Exact-match shortcut
    if (flightIndex[term]) {
      setFilteredFlights([flightIndex[term]]);
      return;
    }

    // Otherwise fallback to substring search
    setFilteredFlights(
      flights.filter(f =>
        (f.callsign && f.callsign.toLowerCase().includes(term)) ||
        f.icao24.toLowerCase().includes(term) ||
        (f.origin_country && f.origin_country.toLowerCase().includes(term))
      )
    );
  }, [searchTerm, flightIndex, flights]);

  // ... rest of your JSX remains unchanged, just replace `filteredFlights` usage ...
  return (
    <div style={{ /* your styles */ }}>
      {/* header, search input etc. */}
      <input
        type="text"
        placeholder="Search by callsign or ICAO24…"
        value={searchTerm}
        onChange={e => setSearchTerm(e.target.value)}
        style={{ /* your styles */ }}
      />
      {/* flight list */}
      <div>
        {filteredFlights.map(flight => (
          <div
            key={flight.icao24}
            onClick={() => onFlightSelect(flight)}
            /* your existing styles */
          >
            {/* flight info */}
          </div>
        ))}
        {/* empty state */}
      </div>
    </div>
  );
}

export default FlightSidebar;
