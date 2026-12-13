import React from 'react';

function LoadingSpinner({ message = 'Loading...', fullScreen = false }) {
  return (
    <div
      className={`w-full flex flex-col items-center justify-center gap-3 px-4 ${
        fullScreen ? 'min-h-[calc(100vh-4.5rem)] bg-gray-50' : 'py-16'
      }`}
    >
      <div
        className="w-10 h-10 rounded-full border-3 border-gray-200 border-t-green-600 animate-spin"
        role="status"
        aria-label={message}
      />
      <p className="text-sm font-medium text-gray-600">{message}</p>
    </div>
  );
}

export default LoadingSpinner;

