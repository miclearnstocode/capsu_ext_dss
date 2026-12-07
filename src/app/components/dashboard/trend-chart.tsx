"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

const usePaintEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function TrendChart({
  values,
  color,
  overview = false,
}: {
  values: readonly number[];
  color: string;
  overview?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  usePaintEffect(() => {
    const element = canvas.current;
    if (!element) return;

    function paint() {
      const context = element?.getContext("2d");
      if (!element || !context) return;
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio, 2);
      element.width = Math.round(width * scale);
      element.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);

      const inset = overview ? 5 : 0;
      const points = values.map((value, index) => [
        inset + (index / (values.length - 1)) * (width - inset * 2),
        height - (value / 100) * height,
      ] as const);
      const trace = () => {
        context.moveTo(points[0][0], points[0][1]);
        points.slice(1).forEach(([x, y], index) => {
          const [previousX, previousY] = points[index];
          if (overview) context.lineTo(x, y);
          else {
            const middle = (previousX + x) / 2;
            context.bezierCurveTo(middle, previousY, middle, y, x, y);
          }
        });
      };

      const gradient = context.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, `${color}${overview ? "44" : "38"}`);
      gradient.addColorStop(1, `${color}04`);
      context.beginPath();
      trace();
      context.lineTo(width - inset, height);
      context.lineTo(inset, height);
      context.closePath();
      context.fillStyle = gradient;
      context.fill();

      context.beginPath();
      trace();
      context.lineWidth = overview ? 2.5 : 2;
      context.lineJoin = "round";
      const stroke = context.createLinearGradient(0, 0, width, 0);
      stroke.addColorStop(0, `${color}35`);
      stroke.addColorStop(1, `${color}bb`);
      context.strokeStyle = overview ? color : stroke;
      context.stroke();

      if (overview) {
        context.fillStyle = color;
        for (const [x, y] of points) {
          context.beginPath();
          context.arc(x, y, 4.5, 0, Math.PI * 2);
          context.fill();
        }
      }
    }

    const observer = new ResizeObserver(paint);
    observer.observe(element);
    paint();
    return () => observer.disconnect();
  }, [color, overview, values]);

  return <canvas aria-hidden="true" ref={canvas} className="h-full w-full" />;
}
