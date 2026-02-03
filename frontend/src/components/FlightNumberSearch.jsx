import React, { useState, useEffect, useCallback, useRef } from 'react';
import useDebounce from '../hooks/useDebounce';
import SuggestionDropdown from './SuggestionDropdown';
import {
  searchFlightByNumber,
  getCachedFlightNumbers,
  getCachedFlight
} from '../services/flightSearchService';

const FlightNumberSearch = ({ onFlightSelect }) => {
  const [flightNumber, setFlightNumber] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef();

  const debouncedNumber = useDebounce(flightNumber.toUpperCase().trim(), 300);

  const performSearch = useCallback(async (number) => {
    if (!number) return;
    setLoading(true);
    setError(null);
    try {
      const result = await searchFlightByNumber(number);
      onFlightSelect(result);
      setIsDropdownOpen(false);
    } catch (err) {
      setError('Flight not found or service unavailable.');
    } finally {
      setLoading(false);
    }
  }, [onFlightSelect]);

  // trigger search when debounced input changes
  useEffect(() => {
    performSearch(debouncedNumber);
  }, [debouncedNumber, performSearch]);

  // update suggestions as the user types
  useEffect(() => {
    const term = flightNumber.toUpperCase().trim();
    if (!term) {
      setSuggestions([]);
      setIsDropdownOpen(false);
    } else {
      const all = getCachedFlightNumbers();
      const filtered = all.filter(key => key.startsWith(term)).slice(0, 5);
      setSuggestions(filtered);
      setIsDropdownOpen(filtered.length > 0);
    }
  }, [flightNumber]);

  const handleSelect = (number, closeOnly = false) => {
    if (closeOnly) {
      setIsDropdownOpen(false);
      return;
    }
    setFlightNumber(number);
    const cached = getCachedFlight(number);
    if (cached) onFlightSelect(cached);
    setIsDropdownOpen(false);
  };

  return (
    <div style={{ padding: '20px', position: 'relative' }}>
      <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
        Flight Number
      </label>
      <input
        ref={inputRef}
        type="text"
        value={flightNumber}
        onChange={e => setFlightNumber(e.target.value)}
        placeholder="e.g., AA123"
        style={{
          width: '100%',
          padding: '10px',
          border: '1px solid #ddd',
          borderRadius: '4px',
          fontSize: '14px'
        }}
      />

      <SuggestionDropdown
        suggestions={suggestions}
        isOpen={isDropdownOpen}
        onSelect={handleSelect}
        anchorRef={inputRef}
      />

      {loading && <div style={{ marginTop: '8px' }}>Searching…</div>}
      {error && <div style={{ marginTop: '8px', color: '#c00' }}>{error}</div>}
    </div>
  );
};

export default FlightNumberSearch;
