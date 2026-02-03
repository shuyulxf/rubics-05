// frontend/src/components/FlightDetails.jsx
import React from 'react';

const FlightDetails = ({ flightDetails, onClose }) => {
  if (!flightDetails) return null;

  const formatTime = (timeString) => {
    if (!timeString) return 'N/A';
    try {
      return new Date(timeString).toLocaleString();
    } catch {
      return timeString;
    }
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'on time':
      case 'arrived':
      case 'departed':
        return '#28a745';
      case 'delayed':
      case 'boarding':
        return '#ffc107';
      case 'cancelled':
        return '#dc3545';
      default:
        return '#6c757d';
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: '600px',
      maxHeight: '80vh',
      backgroundColor: 'white',
      borderRadius: '8px',
      boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
      zIndex: 1002,
      overflow: 'hidden'
    }}>
      {/* Header */}
      <div style={{
        padding: '20px',
        backgroundColor: '#007bff',
        color: 'white',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <h2 style={{ margin: 0, fontSize: '20px' }}>
          {flightDetails.airline} {flightDetails.flight_number}
        </h2>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            color: 'white',
            fontSize: '24px',
            cursor: 'pointer',
            padding: '0',
            width: '30px',
            height: '30px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          ×
        </button>
      </div>

      {/* Content */}
      <div style={{ padding: '20px', maxHeight: 'calc(80vh - 80px)', overflowY: 'auto' }}>
        {/* Route Information */}
        <div style={{ marginBottom: '25px' }}>
          <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#333' }}>Route</h3>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            fontSize: '16px',
            padding: '15px',
            backgroundColor: '#f8f9fa',
            borderRadius: '6px'
          }}>
            <div style={{ textAlign: 'center', flex: 1 }}>
              <div style={{ fontWeight: 'bold', fontSize: '18px' }}>
                {flightDetails.departure_airport}
              </div>
              <div style={{ fontSize: '14px', color: '#666' }}>
                {flightDetails.departure_city || 'Departure'}
              </div>
            </div>
            <div style={{ margin: '0 20px', fontSize: '20px' }}>✈️</div>
            <div style={{ textAlign: 'center', flex: 1 }}>
              <div style={{ fontWeight: 'bold', fontSize: '18px' }}>
                {flightDetails.arrival_airport}
              </div>
              <div style={{ fontSize: '14px', color: '#666' }}>
                {flightDetails.arrival_city || 'Arrival'}
              </div>
            </div>
          </div>
        </div>

        {/* Flight Status */}
        <div style={{ marginBottom: '25px' }}>
          <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#333' }}>Status</h3>
          <div style={{
            padding: '10px 15px',
            backgroundColor: getStatusColor(flightDetails.status),
            color: 'white',
            borderRadius: '6px',
            fontWeight: 'bold',
            textAlign: 'center',
            fontSize: '16px'
          }}>
            {flightDetails.status || 'Unknown'}
          </div>
        </div>

        {/* Schedule Information */}
        <div style={{ marginBottom: '25px' }}>
          <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#333' }}>Schedule</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div style={{ padding: '15px', border: '1px solid #ddd', borderRadius: '6px' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>Scheduled Departure</div>
              <div>{formatTime(flightDetails.scheduled_departure)}</div>
              {flightDetails.actual_departure && (
                <>
                  <div style={{ fontWeight: 'bold', marginTop: '10px', marginBottom: '5px' }}>Actual Departure</div>
                  <div>{formatTime(flightDetails.actual_departure)}</div>
                </>
              )}
            </div>
            <div style={{ padding: '15px', border: '1px solid #ddd', borderRadius: '6px' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>Scheduled Arrival</div>
              <div>{formatTime(flightDetails.scheduled_arrival)}</div>
              {flightDetails.actual_arrival && (
                <>
                  <div style={{ fontWeight: 'bold', marginTop: '10px', marginBottom: '5px' }}>Actual Arrival</div>
                  <div>{formatTime(flightDetails.actual_arrival)}</div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Aircraft Information */}
        {(flightDetails.aircraft || flightDetails.registration) && (
          <div style={{ marginBottom: '25px' }}>
            <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#333' }}>Aircraft</h3>
            <div style={{ padding: '15px', border: '1px solid #ddd', borderRadius: '6px' }}>
              {flightDetails.aircraft && (
                <div style={{ marginBottom: '8px' }}>
                  <strong>Type:</strong> {flightDetails.aircraft}
                </div>
              )}
              {flightDetails.registration && (
                <div style={{ marginBottom: '8px' }}>
                  <strong>Registration:</strong> {flightDetails.registration}
                </div>
              )}
              {flightDetails.icao24 && (
                <div>
                  <strong>ICAO24:</strong> {flightDetails.icao24}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Additional Information */}
        <div>
          <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#333' }}>Additional Information</h3>
          <div style={{ padding: '15px', border: '1px solid #ddd', borderRadius: '6px' }}>
            {flightDetails.gate && (
              <div style={{ marginBottom: '8px' }}>
                <strong>Gate:</strong> {flightDetails.gate}
              </div>
            )}
            {flightDetails.terminal && (
              <div style={{ marginBottom: '8px' }}>
                <strong>Terminal:</strong> {flightDetails.terminal}
              </div>
            )}
            {flightDetails.duration && (
              <div style={{ marginBottom: '8px' }}>
                <strong>Flight Duration:</strong> {flightDetails.duration}
              </div>
            )}
            {flightDetails.distance && (
              <div>
                <strong>Distance:</strong> {flightDetails.distance}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlightDetails;