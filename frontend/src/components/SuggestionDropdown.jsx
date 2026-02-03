import React, { useEffect, useRef, useState } from 'react';

export default function SuggestionDropdown({
  suggestions = [],
  isOpen,
  onSelect,
  anchorRef,
  maxHeight = 200,
}) {
  const dropdownRef = useRef();
  const [highlighted, setHighlighted] = useState(0);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target) &&
        anchorRef.current &&
        !anchorRef.current.contains(e.target)
      ) {
        onSelect(null, /* closeOnly */ true);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onSelect, anchorRef]);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e) => {
      if (!isOpen) return;
      if (e.key === 'ArrowDown') {
        setHighlighted((h) => Math.min(h + 1, suggestions.length - 1));
      } else if (e.key === 'ArrowUp') {
        setHighlighted((h) => Math.max(h - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onSelect(suggestions[highlighted]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, suggestions, highlighted, onSelect]);

  if (!isOpen || suggestions.length === 0) return null;

  return (
    <ul
      ref={dropdownRef}
      style={{
        position: 'absolute',
        top: anchorRef.current.getBoundingClientRect().bottom + window.scrollY,
        left: anchorRef.current.getBoundingClientRect().left + window.scrollX,
        width: anchorRef.current.offsetWidth,
        maxHeight: `${maxHeight}px`,
        overflowY: 'auto',
        background: 'white',
        border: '1px solid #ddd',
        borderRadius: '4px',
        padding: 0,
        margin: 0,
        zIndex: 1000,
        listStyle: 'none',
      }}
    >
      {suggestions.map((item, idx) => (
        <li
          key={item}
          onMouseEnter={() => setHighlighted(idx)}
          onClick={() => onSelect(item)}
          style={{
            padding: '8px 12px',
            background: idx === highlighted ? '#f0f8ff' : 'white',
            cursor: 'pointer',
          }}
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
