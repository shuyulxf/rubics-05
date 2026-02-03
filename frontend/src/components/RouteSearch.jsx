// frontend/src/components/RouteSearch.jsx
import React, { useState, useEffect } from 'react';
import { searchFlightsByRoute } from '../services/flightSearchService';

const RouteSearch = ({ onFlightSelect }) => {
  const [fromAirport, setFromAirport] = useState('');
  const [toAirport, setToAirport] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSearch = async () => {
    if (!fromAirport.trim() || !toAirport.trim()) {
      setError('Please enter both departure and arrival airports');
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      const results = await searchFlightsByRoute(fromAirport.trim(), toAirport.trim());
      setSearchResults(results);
    } catch (err) {
      setError('Failed to search flights. Please try again.');
      console.error('Route search error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <div style={{ padding: '20px', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Search Form */}
      <div style={{ marginBottom: '20px' }}>
        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', fontWeight: 'bold' }}>
            From Airport (IATA/ICAO)
          </label>
          <input
            type="text"
            placeholder="e.g., LAX, KLAX"
            value={fromAirport}
            onChange={(e) => setFromAirport(e.target.value.toUpperCase())}
            onKeyPress={handleKeyPress}
            style={{
              width: '100%',
              padding: '10px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '14px'
            }}
          />
        </div>
        
        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', fontWeight: 'bold' }}>
            To Airport (IATA/ICAO)
          </label>
          <input
            type="text"
            placeholder="e.g., JFK, KJFK"
            value={toAirport}
            onChange={(e) => setToAirport(e.target.value.toUpperCase())}
            onKeyPress={handleKeyPress}
            style={{
              width: '100%',
              padding: '10px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '14px'
            }}
          />
        </div>
        
        <button
          onClick={handleSearch}
          disabled={loading}
          style={{
            width: '100%',
            padding: '12px',
            backgroundColor: loading ? '#ccc' : '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: 'bold'
          }}
        >
          {loading ? 'Searching...' : 'Search Flights'}
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div style={{
          padding: '10px',
          backgroundColor: '#f8d7da',
          color: '#721c24',
          border: '1px solid #f5c6cb',
          borderRadius: '4px',
          marginBottom: '15px',
          fontSize: '14px'
        }}>
          {error}
        </div>
      )}

      {/* Search Results */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {searchResults.length > 0 && (
          <div>
            <h4 style={{ margin: '0 0 15px 0', fontSize: '16px' }}>
              Found {searchResults.length} flight(s)
            </h4>
            {searchResults.map((flight, index) => (
              <div
                key={index}
                onClick={() => onFlightSelect(flight)}
                style={{
                  padding: '15px',
                  margin: '10px 0',
                  border: '1px solid #ddd',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  backgroundColor: 'white',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => e.target.style.backgroundColor = '#f8f9fa'}
                onMouseLeave={(e) => e.target.style.backgroundColor = 'white'}
              >
                <div style={{ fontWeight: 'bold', fontSize: '16px', marginBottom: '8px' }}>
                  {flight.airline} {flight.flight_number}
                </div>
                <div style={{ fontSize: '14px', color: '#666', marginBottom: '5px' }}>
                  {flight.departure_airport} → {flight.arrival_airport}
                </div>
                <div style={{ fontSize: '12px', color: '#888' }}>
                  Departure: {flight.scheduled_departure} | Arrival: {flight.scheduled_arrival}
                </div>
                {flight.aircraft && (
                  <div style={{ fontSize: '12px', color: '#888', marginTop: '3px' }}>
                    Aircraft: {flight.aircraft}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default RouteSearch;