import React from 'react';

function LoadingSpinner({ message = 'Loading...', fullScreen = false }) {
  return (
    <div
      className={`w-full flex flex-col items-center justify-center gap-3 px-4 ${
        fullScreen ? 'min-h-[calc(100vh-4rem)] bg-[#F8F9FA]' : 'py-16'
      }`}
    >
      <div
        className="w-9 h-9 rounded-full border-3 border-gray-200 border-t-[#2D8A68] animate-spin"
        role="status"
        aria-label={message}
      />
      <p className="text-sm font-medium text-gray-500">{message}</p>
    </div>
  );
}

export default LoadingSpinner;
