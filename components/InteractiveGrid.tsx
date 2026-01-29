
import React, { useEffect, useRef } from 'react';

const TILE_SIZE = 75;
const REPEL_RADIUS = 220; // Increased for monitors
const LIFT_STRENGTH = 55; // More pronounced lift
const INERTIA = 0.15; // Snappier response

export const InteractiveGrid: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef({ x: -1000, y: -1000, active: false, lastMove: 0 });
  const timeRef = useRef(0);
  const tilesRef = useRef<{ el: HTMLDivElement; x: number; y: number; curZ: number; curGlow: number }[]>([]);

  useEffect(() => {
    if (!gridRef.current) return;

    const generateGrid = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const cols = Math.ceil(width / TILE_SIZE) + 1;
      const rows = Math.ceil(height / TILE_SIZE) + 1;

      gridRef.current!.innerHTML = '';
      tilesRef.current = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * TILE_SIZE;
          const y = r * TILE_SIZE;

          const tile = document.createElement('div');
          tile.className = 'grid-tile';
          tile.style.left = `${x}px`;
          tile.style.top = `${y}px`;
          tile.style.width = `${TILE_SIZE - 6}px`; // Wider gap for cleaner look
          tile.style.height = `${TILE_SIZE - 6}px`;

          gridRef.current!.appendChild(tile);
          tilesRef.current.push({ el: tile, x: x + TILE_SIZE / 2, y: y + TILE_SIZE / 2, curZ: 0, curGlow: 0 });
        }
      }
    };

    generateGrid();
    window.addEventListener('resize', generateGrid);

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
      mouseRef.current.active = true;
      mouseRef.current.lastMove = Date.now();
    };

    window.addEventListener('mousemove', handleMouseMove);

    let rafId: number;

    const animate = () => {
      timeRef.current += 0.035;
      
      if (Date.now() - mouseRef.current.lastMove > 200) {
        mouseRef.current.active = false;
      }

      tilesRef.current.forEach((tile) => {
        let targetZ = 0;
        let targetGlow = 0;

        const dx = mouseRef.current.x - tile.x;
        const dy = mouseRef.current.y - tile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (mouseRef.current.active && dist < REPEL_RADIUS) {
          const power = 1 - (dist / REPEL_RADIUS);
          // Ease-out power
          const easedPower = power * power * (3 - 2 * power);
          targetZ = easedPower * LIFT_STRENGTH;
          targetGlow = easedPower;
        } else {
          // Subtle Idle Breathing Wave
          targetZ = Math.sin(timeRef.current + (tile.x / 500) + (tile.y / 500)) * 6;
          targetGlow = 0;
        }

        // Apply Physics with Inertia
        tile.curZ += (targetZ - tile.curZ) * INERTIA;
        tile.curGlow += (targetGlow - tile.curGlow) * INERTIA;

        tile.el.style.transform = `translateZ(${tile.curZ}px) rotateX(${tile.curGlow * 5}deg) rotateY(${tile.curGlow * -5}deg)`;
        tile.el.style.boxShadow = tile.curGlow > 0.01 
          ? `0 20px 60px rgba(16, 185, 129, ${tile.curGlow * 0.5})` 
          : 'none';
        tile.el.style.borderColor = `rgba(16, 185, 129, ${0.05 + tile.curGlow * 0.4})`;
        tile.el.style.background = `rgba(255, 255, 255, ${0.015 + tile.curGlow * 0.05})`;
      });

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', generateGrid);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return (
    <div className="grid-container" ref={containerRef}>
      <style>{`
        .grid-container {
          position: absolute;
          width: 100%;
          height: 100%;
          overflow: hidden;
          perspective: 1500px;
          background: #010a08;
        }
        .grid-wrapper {
          position: absolute;
          width: 100%;
          height: 100%;
          transform-style: preserve-3d;
        }
        .grid-tile {
          position: absolute;
          background: rgba(255, 255, 255, 0.01);
          border: 1px solid rgba(16, 185, 129, 0.06);
          border-radius: 16px;
          transform-style: preserve-3d;
          will-change: transform, box-shadow;
          pointer-events: none;
        }
      `}</style>
      <div className="grid-wrapper" ref={gridRef}></div>
    </div>
  );
};
