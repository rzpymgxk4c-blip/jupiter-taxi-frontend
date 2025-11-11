// MapPlaceholder.web.js - Web placeholder for react-native-maps
import React from 'react';

// Mock MapView component for web
const MapView = ({ children, style, ...props }) => {
  return React.createElement('div', { style: { ...style, display: 'flex', alignItems: 'center', justifyContent: 'center' } }, children);
};

// Mock Marker component for web
const Marker = ({ children, ...props }) => {
  return React.createElement('div', { style: { position: 'absolute' } }, children);
};

// Mock PROVIDER_GOOGLE constant
const PROVIDER_GOOGLE = 'google';

// Export as default and named exports to match react-native-maps
export default MapView;
export { Marker, PROVIDER_GOOGLE };