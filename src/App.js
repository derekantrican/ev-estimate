import { useState, useEffect, useCallback } from 'react';
import './App.css';

const EVENT_TYPES = [
  { id: 'doors-open', label: 'Doors Open', emoji: '🚪', color: '#4caf50' },
  { id: 'doors-close', label: 'Doors Close', emoji: '🔒', color: '#2196f3' },
  { id: 'delay-start', label: 'Delay Start', emoji: '⏸️', color: '#ff9800' },
  { id: 'delay-end', label: 'Delay End', emoji: '▶️', color: '#9c27b0' },
];

function getLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 10000 }
    );
  });
}

function App() {
  const [legs, setLegs] = useState([{ id: 1, name: 'Leg 1', dataPoints: [] }]);
  const [currentLegIndex, setCurrentLegIndex] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [recording, setRecording] = useState(null);

  useEffect(() => {
    const savedData = localStorage.getItem('metroCommuteData');
    if (savedData) {
      const parsed = JSON.parse(savedData);
      setLegs(parsed.legs || [{ id: 1, name: 'Leg 1', dataPoints: [] }]);
      setCurrentLegIndex(parsed.currentLegIndex || 0);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('metroCommuteData', JSON.stringify({ legs, currentLegIndex }));
  }, [legs, currentLegIndex]);

  const handleEventPress = useCallback(async (eventType) => {
    setRecording(eventType.id);
    const timestamp = new Date().toISOString();
    const location = await getLocation();

    const newDataPoint = {
      id: Date.now(),
      timestamp,
      eventType: eventType.id,
      eventLabel: eventType.label,
      location,
    };

    setLegs(prev => {
      const updated = [...prev];
      updated[currentLegIndex] = {
        ...updated[currentLegIndex],
        dataPoints: [...updated[currentLegIndex].dataPoints, newDataPoint],
      };
      return updated;
    });
    setRecording(null);
  }, [currentLegIndex]);

  const handleStartNewLeg = () => {
    const newLeg = {
      id: Date.now(),
      name: `Leg ${legs.length + 1}`,
      dataPoints: [],
    };
    setLegs(prev => [...prev, newLeg]);
    setCurrentLegIndex(legs.length);
    setMenuOpen(false);
  };

  const handleClearData = () => {
    if (window.confirm('Are you sure you want to clear all data? This cannot be undone.')) {
      setLegs([{ id: Date.now(), name: 'Leg 1', dataPoints: [] }]);
      setCurrentLegIndex(0);
      localStorage.removeItem('metroCommuteData');
      setMenuOpen(false);
    }
  };

  const handleExportData = () => {
    let csv = 'Leg,Event,Timestamp,Latitude,Longitude,Accuracy (m)\n';

    legs.forEach(leg => {
      leg.dataPoints.forEach(point => {
        const lat = point.location?.lat ?? '';
        const lng = point.location?.lng ?? '';
        const acc = point.location?.accuracy ? point.location.accuracy.toFixed(1) : '';
        csv += `"${leg.name}","${point.eventLabel}","${new Date(point.timestamp).toLocaleString()}",${lat},${lng},${acc}\n`;
      });
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `metro-commute-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    setMenuOpen(false);
  };

  const currentLeg = legs[currentLegIndex];
  const totalDataPoints = legs.reduce((sum, leg) => sum + leg.dataPoints.length, 0);

  const eventColor = (eventId) => EVENT_TYPES.find(e => e.id === eventId)?.color || '#61dafb';

  return (
    <div className="App">
      <button className="hamburger-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
        <span></span>
        <span></span>
        <span></span>
      </button>

      <div className={`side-menu ${menuOpen ? 'open' : ''}`}>
        <button className="close-menu" onClick={() => setMenuOpen(false)}>×</button>
        <h2>Menu</h2>
        <button className="menu-item" onClick={handleStartNewLeg}>🚇 Start New Leg</button>
        <button className="menu-item" onClick={handleExportData}>📥 Export Data</button>
        <button className="menu-item danger" onClick={handleClearData}>🗑️ Clear All Data</button>
        <div className="menu-info">
          <p>Total Legs: {legs.length}</p>
          <p>Total Events: {totalDataPoints}</p>
        </div>
      </div>

      {menuOpen && <div className="overlay" onClick={() => setMenuOpen(false)}></div>}

      <header className="App-header">
        <h1>Metro Commute Tracker</h1>
        <p className="current-leg">Current: {currentLeg.name}</p>
      </header>

      <main className="App-main">
        <div className="event-buttons">
          {EVENT_TYPES.map(evt => (
            <button
              key={evt.id}
              className={`event-button ${recording === evt.id ? 'recording' : ''}`}
              style={{ '--btn-color': evt.color }}
              onClick={() => handleEventPress(evt)}
              disabled={recording !== null}
            >
              <span className="event-emoji">{evt.emoji}</span>
              <span className="event-label">{evt.label}</span>
              {recording === evt.id && <span className="event-recording">Recording…</span>}
            </button>
          ))}
        </div>

        <div className="data-summary">
          <h2>{currentLeg.name} — {currentLeg.dataPoints.length} Events</h2>
          {currentLeg.dataPoints.length > 0 && (
            <div className="recent-entries">
              <h3>All Events</h3>
              {[...currentLeg.dataPoints].reverse().map(point => (
                <div key={point.id} className="data-point" style={{ borderLeftColor: eventColor(point.eventType) }}>
                  <div className="data-row">
                    <span className="event-type-tag" style={{ background: eventColor(point.eventType) }}>
                      {point.eventLabel}
                    </span>
                    {point.location && (
                      <span className="location-info" title={`Accuracy: ${point.location.accuracy?.toFixed(0)}m`}>
                        📍 {point.location.lat.toFixed(4)}, {point.location.lng.toFixed(4)}
                      </span>
                    )}
                    {!point.location && <span className="location-info no-loc">📍 No GPS</span>}
                  </div>
                  <div className="timestamp">
                    {new Date(point.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;