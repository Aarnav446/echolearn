import React, { useEffect, useRef } from 'react';

interface MatrixEffectProps {
    className?: string;
}

interface GridCell {
    x: number;
    y: number;
    baseX: number;
    baseY: number;
}

export const MatrixEffect: React.FC<MatrixEffectProps> = ({ className }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const mouseRef = useRef({ x: -1000, y: -1000 });
    const gridRef = useRef<GridCell[]>([]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = canvas.width = canvas.offsetWidth;
        let height = canvas.height = canvas.offsetHeight;

        const tileSize = 70;
        const gap = 2; // Small gap for grid look

        const initGrid = () => {
            gridRef.current = [];
            const cols = Math.ceil(width / tileSize);
            const rows = Math.ceil(height / tileSize);

            for (let row = 0; row < rows; row++) {
                for (let col = 0; col < cols; col++) {
                    const x = col * tileSize;
                    const y = row * tileSize;
                    gridRef.current.push({
                        x,
                        y,
                        baseX: x,
                        baseY: y,
                    });
                }
            }
        };

        initGrid();

        const handleResize = () => {
            width = canvas.width = canvas.offsetWidth;
            height = canvas.height = canvas.offsetHeight;
            initGrid();
        };

        const handleMouseMove = (e: MouseEvent) => {
            const rect = canvas.getBoundingClientRect();
            mouseRef.current = {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            };
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('resize', handleResize);

        const draw = () => {
            // Clear canvas
            ctx.clearRect(0, 0, width, height);

            const mx = mouseRef.current.x;
            const my = mouseRef.current.y;
            const repulsionRadius = 300; // Larger radius for the larger tiles

            gridRef.current.forEach((cell) => {
                // Calculate repulsion
                const centerX = cell.baseX + tileSize / 2;
                const centerY = cell.baseY + tileSize / 2;

                const dx = centerX - mx;
                const dy = centerY - my;
                const dist = Math.sqrt(dx * dx + dy * dy);

                let targetX = cell.baseX;
                let targetY = cell.baseY;
                let scale = 1;
                let opacity = 0.03; // Base subtle opacity

                if (dist < repulsionRadius) {
                    const force = (repulsionRadius - dist) / repulsionRadius;
                    const angle = Math.atan2(dy, dx);
                    const pushFactor = 40;

                    targetX += Math.cos(angle) * force * pushFactor;
                    targetY += Math.sin(angle) * force * pushFactor;

                    // Highlight effect near mouse
                    opacity = 0.03 + force * 0.15;
                    scale = 1 - force * 0.1; // Slightly shrink near mouse for "pressure" feel
                }

                // Smooth physics
                cell.x += (targetX - cell.x) * 0.1;
                cell.y += (targetY - cell.y) * 0.1;

                // Draw solid square
                ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;

                const size = (tileSize - gap) * scale;
                const offset = (tileSize - size) / 2;

                // Use fillRect for solid squares
                ctx.fillRect(cell.x + offset, cell.y + offset, size, size);
            });

            requestAnimationFrame(draw);
        };

        const animationId = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(animationId);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('resize', handleResize);
        };
    }, []);

    return <canvas ref={canvasRef} className={className} />;
};
