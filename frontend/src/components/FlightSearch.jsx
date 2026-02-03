// frontend/src/components/FlightSearch.jsx
import React, { useState } from 'react';
import RouteSearch from './RouteSearch';
import FlightNumberSearch from './FlightNumberSearch';

const FlightSearch = ({ onFlightSelect, onClose }) => {
  const [searchType, setSearchType] = useState('route'); // 'route' or 'flightNumber'

  return (
    <div style={{
      position: 'fixed',
      right: '350px',
      top: '0',
      width: '400px',
      height: '100vh',
      backgroundColor: 'white',
      boxShadow: '-2px 0 10px rgba(0,0,0,0.1)',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 1000,
      borderLeft: '1px solid #ddd'
    }}>
      {/* Header */}
      <div style={{
        padding: '20px',
        borderBottom: '1px solid #eee',
        backgroundColor: '#f8f9fa'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>Flight Search</h3>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '20px',
              cursor: 'pointer',
              color: '#666'
            }}
          >
            ×
          </button>
        </div>
        
        {/* Search Type Toggle */}
        <div style={{ marginTop: '15px' }}>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => setSearchType('route')}
              style={{
                flex: 1,
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px',
                backgroundColor: searchType === 'route' ? '#007bff' : 'white',
                color: searchType === 'route' ? 'white' : '#333',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              Search by Route
            </button>
            <button
              onClick={() => setSearchType('flightNumber')}
              style={{
                flex: 1,
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px',
                backgroundColor: searchType === 'flightNumber' ? '#007bff' : 'white',
                color: searchType === 'flightNumber' ? 'white' : '#333',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              Search by Flight #
            </button>
          </div>
        </div>
      </div>

      {/* Search Content */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        {searchType === 'route' ? (
          <RouteSearch onFlightSelect={onFlightSelect} />
        ) : (
          <FlightNumberSearch onFlightSelect={onFlightSelect} />
        )}
      </div>
    </div>
  );
};

export default FlightSearch;