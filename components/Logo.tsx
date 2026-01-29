
import React from 'react';

interface LogoProps {
  size?: number;
  className?: string;
}

export const EchoLogo: React.FC<LogoProps> = ({ size = 24, className = "" }) => {
  return (
    <div
      className={`flex items-center justify-center relative ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src="/logo.png"
        alt="EchoLearn Logo"
        className="w-full h-full object-contain"
        style={{ width: size, height: size }}
      />
    </div>
  );
};
