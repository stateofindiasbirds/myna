import React from "react";

/**
 * Map | Satellite basemap switch. value is Google map type: 'roadmap' | 'hybrid'
 */
const BaseLayerToggle = ({ value = "roadmap", onChange, className = "", style }) => {
  const isSatellite = value === "hybrid" || value === "satellite";

  const btnStyle = (active) => ({
    border: "none",
    padding: "6px 12px",
    cursor: "pointer",
    fontSize: 12,
    fontFamily: '"Gandhi Sans Regular", sans-serif',
    background: active ? "#DAB830" : "#fff",
    color: active ? "#fff" : "#333",
    fontWeight: active ? 700 : 400,
  });

  return (
    <div
      className={className}
      style={{
        display: "inline-flex",
        borderRadius: 4,
        overflow: "hidden",
        boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
        border: "1px solid rgba(0,0,0,0.15)",
        zIndex: 1000,
        ...style,
      }}
      role="group"
      aria-label="Map base layer"
    >
      <button
        type="button"
        style={btnStyle(!isSatellite)}
        aria-pressed={!isSatellite}
        onClick={() => onChange && onChange("roadmap")}
      >
        Map
      </button>
      <button
        type="button"
        style={btnStyle(isSatellite)}
        aria-pressed={isSatellite}
        onClick={() => onChange && onChange("hybrid")}
      >
        Satellite
      </button>
    </div>
  );
};

export default BaseLayerToggle;
