import React, { useId, useState } from 'react';
import { AxisConfig, GraphCalculationOutput, Point2D, KeyPointSpec } from '../../types/graph';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAppState } from '../../context/AppStateContext';
import { resolveGraphDomain } from '../../engine/graphDomain';

interface GraphContainerProps {
  data: GraphCalculationOutput;
  title: string;
  visibilityScope: string;
}

/**
 * Clips a polyline against the axis plot rectangle [xMin, xMax] x [yMin, yMax]
 * using Liang-Barsky segment clipping so curve labels attach at actual visible borders.
 */
function clipPolylineToAxes(points: Point2D[], axes: AxisConfig): Point2D[] {
  const { xMin, xMax, yMin, yMax } = axes;
  const inside = (pt: Point2D) => pt.x >= xMin && pt.x <= xMax && pt.y >= yMin && pt.y <= yMax;

  if (points.length === 0) return [];
  if (points.length === 1) return inside(points[0]) ? [points[0]] : [];

  const clipped: Point2D[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;

    let t0 = 0;
    let t1 = 1;
    const checks: [number, number][] = [
      [-dx, p0.x - xMin],
      [dx, xMax - p0.x],
      [-dy, p0.y - yMin],
      [dy, yMax - p0.y]
    ];

    let visible = true;
    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-12) {
        if (q < 0) {
          visible = false;
          break;
        }
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) {
            visible = false;
            break;
          }
          if (r > t0) t0 = r;
        } else {
          if (r < t0) {
            visible = false;
            break;
          }
          if (r < t1) t1 = r;
        }
      }
    }

    if (visible) {
      const a = { x: p0.x + t0 * dx, y: p0.y + t0 * dy };
      const b = { x: p0.x + t1 * dx, y: p0.y + t1 * dy };
      const prev = clipped[clipped.length - 1];
      if (!prev || Math.hypot(prev.x - a.x, prev.y - a.y) > 1e-6) {
        clipped.push(a);
      }
      if (Math.hypot(a.x - b.x, a.y - b.y) > 1e-6 || clipped.length === 0) {
        clipped.push(b);
      }
    }
  }
  return clipped;
}

export const GraphContainer: React.FC<GraphContainerProps> = ({ data, title, visibilityScope }) => {
  const { language, tr } = useLanguage();
  const { layerVisibility, hiddenCurveIds } = useAppState();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `plot-clip-${uid}`;
  const axisArrowId = `axis-arrow-${uid}`;
  const patDiagonalLeftId = `pat-diagonal-left-${uid}`;
  const patDiagonalRightId = `pat-diagonal-right-${uid}`;
  const patCrossId = `pat-cross-${uid}`;
  const patDotsId = `pat-dots-${uid}`;

  // SVG dimensions & padding (Standard 4:3 high-res responsive viewBox)
  const svgWidth = 640;
  const svgHeight = 480;
  const padding = { top: 40, right: 75, bottom: 62, left: 70 };

  const plotWidth = svgWidth - padding.left - padding.right;
  const plotHeight = svgHeight - padding.top - padding.bottom;

  const { curves, points, shadedAreas } = data;
  const hiddenForThisGraph = hiddenCurveIds[visibilityScope] || [];
  const visibleCurves = curves.filter((c) => c.visible && !hiddenForThisGraph.includes(c.id));
  const domain = resolveGraphDomain({
    axes: data.axes,
    curves: curves.filter((curve) => curve.visible),
    points,
    shadedAreas
  });
  const axes = domain.axes;
  const visiblePoints = points.filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
  const visibleShadedAreas = shadedAreas.filter((area) => area.visible && area.points.length > 0);

  // Coordinate transforms: Economic Space -> SVG Space
  const scaleX = (x: number): number => {
    const range = axes.xMax - axes.xMin;
    if (range === 0) return padding.left;
    return padding.left + ((x - axes.xMin) / range) * plotWidth;
  };

  const scaleY = (y: number): number => {
    const range = axes.yMax - axes.yMin;
    if (range === 0) return svgHeight - padding.bottom;
    // Invert Y for SVG coordinates
    return svgHeight - padding.bottom - ((y - axes.yMin) / range) * plotHeight;
  };

  // Convert economic points array to SVG path 'd' string
  const pointsToSvgPath = (pts: Point2D[]): string => {
    if (pts.length === 0) return '';
    return pts.reduce((acc, pt, idx) => {
      const sx = scaleX(pt.x);
      const sy = scaleY(pt.y);
      return idx === 0 ? `M ${sx} ${sy}` : `${acc} L ${sx} ${sy}`;
    }, '');
  };

  // Generate tick steps
  const xTicks: number[] = [];
  const xStep = axes.xStep && axes.xStep > 0 ? axes.xStep : Math.max(1e-6, (axes.xMax - axes.xMin) / 5);
  for (let val = axes.xMin; val <= axes.xMax + 1e-9; val += xStep) {
    xTicks.push(Number(val.toFixed(xStep < 0.2 ? 2 : 1)));
  }
  const xTickLabelStride = xTicks.length > 7 ? Math.ceil((xTicks.length - 1) / 6) : 1;

  const yTicks: number[] = [];
  const yStep = axes.yStep && axes.yStep > 0 ? axes.yStep : Math.max(1e-6, (axes.yMax - axes.yMin) / 5);
  for (let val = axes.yMin; val <= axes.yMax + 1e-9; val += yStep) {
    yTicks.push(Number(val.toFixed(yStep < 0.2 ? 2 : 1)));
  }
  const yTickLabelStride = yTicks.length > 7 ? Math.ceil((yTicks.length - 1) / 6) : 1;

  // Interactive mouse tracking (accounting for preserveAspectRatio="xMidYMid meet" letterboxing)
  const [hoverCoord, setHoverCoord] = useState<{ xVal: number; yVal: number; px: number; py: number } | null>(null);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const scale = Math.min(rect.width / svgWidth, rect.height / svgHeight);
    const offsetX = (rect.width - svgWidth * scale) / 2;
    const offsetY = (rect.height - svgHeight * scale) / 2;

    const svgX = (e.clientX - rect.left - offsetX) / scale;
    const svgY = (e.clientY - rect.top - offsetY) / scale;

    if (
      svgX >= padding.left &&
      svgX <= svgWidth - padding.right &&
      svgY >= padding.top &&
      svgY <= svgHeight - padding.bottom
    ) {
      const xRange = axes.xMax - axes.xMin;
      const yRange = axes.yMax - axes.yMin;
      const xVal = axes.xMin + ((svgX - padding.left) / plotWidth) * xRange;
      const yVal = axes.yMin + ((svgHeight - padding.bottom - svgY) / plotHeight) * yRange;
      setHoverCoord({ xVal, yVal, px: svgX, py: svgY });
    } else {
      setHoverCoord(null);
    }
  };

  // ---------------------------------------------------------------------------
  // ANTI-COLLISION ENGINE 1: 8-Direction Radial Placement for Key Point Badges
  // ---------------------------------------------------------------------------
  interface PointBadgeLayout {
    pt: KeyPointSpec;
    sx: number;
    sy: number;
    tx: number;
    ty: number;
    anchor: 'start' | 'end' | 'middle';
    badgeWidth: number;
    badgeHeight: number;
    rectX: number;
    rectY: number;
  }

  const CANDIDATE_OFFSETS: Array<{ dx: number; dy: number; anchor: 'start' | 'end' | 'middle' }> = [
    { dx: 11, dy: -9, anchor: 'start' },    // Top-Right (default preference)
    { dx: -11, dy: -9, anchor: 'end' },     // Top-Left
    { dx: 11, dy: 13, anchor: 'start' },    // Bottom-Right
    { dx: -11, dy: 13, anchor: 'end' },     // Bottom-Left
    { dx: 0, dy: -18, anchor: 'middle' },   // Top-Center
    { dx: 0, dy: 20, anchor: 'middle' },    // Bottom-Center
    { dx: 14, dy: 2, anchor: 'start' },     // Direct Right
    { dx: -14, dy: 2, anchor: 'end' }       // Direct Left
  ];

  const pointLayouts: PointBadgeLayout[] = [];

  visiblePoints.forEach((pt) => {
    const sx = scaleX(pt.x);
    const sy = scaleY(pt.y);
    const textLen = pt.shortLabel.length;
    const badgeWidth = Math.max(34, textLen * 7.8 + 12);
    const badgeHeight = 18;

    let bestScore = -999999;
    let bestLayout = {
      tx: sx + 10,
      ty: sy - 8,
      anchor: 'start' as 'start' | 'end' | 'middle',
      rectX: sx + 6,
      rectY: sy - 21
    };

    for (const cand of CANDIDATE_OFFSETS) {
      const tx = sx + cand.dx;
      const ty = sy + cand.dy;
      const rectX = cand.anchor === 'end' ? tx - badgeWidth + 2 : cand.anchor === 'middle' ? tx - badgeWidth / 2 : tx - 4;
      const rectY = ty - 13;

      let penalty = 0;

      // 1. Boundary Penalties
      if (rectX < padding.left + 2) penalty += 2000;
      if (rectX + badgeWidth > svgWidth - padding.right - 2) penalty += 2000;
      if (rectY < padding.top + 2) penalty += 2000;
      if (rectY + badgeHeight > svgHeight - padding.bottom - 4) penalty += 2000;

      // 2. Collision with previously placed badges (AABB overlap)
      for (const placed of pointLayouts) {
        const overlapX = Math.max(0, Math.min(rectX + badgeWidth, placed.rectX + placed.badgeWidth) - Math.max(rectX, placed.rectX));
        const overlapY = Math.max(0, Math.min(rectY + badgeHeight, placed.rectY + placed.badgeHeight) - Math.max(rectY, placed.rectY));
        if (overlapX > 0 && overlapY > 0) {
          penalty += 5000 + (overlapX * overlapY * 10);
        }
      }

      // 3. Collision with other point core dots
      for (const other of visiblePoints) {
        if (other.id === pt.id) continue;
        const osx = scaleX(other.x);
        const osy = scaleY(other.y);
        if (osx >= rectX - 5 && osx <= rectX + badgeWidth + 5 && osy >= rectY - 5 && osy <= rectY + badgeHeight + 5) {
          penalty += 1500;
        }
      }

      // Bias slightly toward top-right default
      const candidateScore = -penalty - Math.abs(cand.dx - 11) - Math.abs(cand.dy + 9);

      if (candidateScore > bestScore) {
        bestScore = candidateScore;
        bestLayout = { tx, ty, anchor: cand.anchor, rectX, rectY };
      }
    }

    pointLayouts.push({
      pt,
      sx,
      sy,
      tx: bestLayout.tx,
      ty: bestLayout.ty,
      anchor: bestLayout.anchor,
      badgeWidth,
      badgeHeight,
      rectX: bestLayout.rectX,
      rectY: bestLayout.rectY
    });
  });

  // ---------------------------------------------------------------------------
  // ANTI-COLLISION ENGINE 2: Drop-Line Badges & Standard Tick Collision Tracking
  // ---------------------------------------------------------------------------
  const visibleDropX = visiblePoints.filter((p) => p.showDropLines && p.xLabel);
  const sortedDropX = [...visibleDropX].sort((a, b) => scaleX(a.x) - scaleX(b.x));
  const dropXConfig: Record<string, { tier: number; yPos: number; sx: number }> = {};
  let lastSx = -999;
  let curTier = 0;

  sortedDropX.forEach((pt) => {
    const sx = scaleX(pt.x);
    if (sx - lastSx < 42) {
      curTier = curTier === 0 ? 1 : 0;
    } else {
      curTier = 0;
    }
    lastSx = sx;
    dropXConfig[pt.id] = {
      tier: curTier,
      yPos: svgHeight - padding.bottom + (curTier === 0 ? 16 : 29),
      sx
    };
  });

  // Active Drop Coordinates for Standard Tick Suppression
  const activeDropXCoords = sortedDropX.map((p) => scaleX(p.x));

  const visibleDropY = visiblePoints.filter((p) => p.showDropLines && p.yLabel);
  const sortedDropY = [...visibleDropY].sort((a, b) => scaleY(a.y) - scaleY(b.y));
  const dropYConfig: Record<string, { yShift: number; sy: number }> = {};
  let lastSy = -999;
  let yShift = 0;

  sortedDropY.forEach((pt) => {
    const sy = scaleY(pt.y);
    if (sy - lastSy < 18) {
      yShift = yShift === 0 ? -9 : yShift === -9 ? 9 : 0;
    } else {
      yShift = 0;
    }
    lastSy = sy;
    dropYConfig[pt.id] = { yShift, sy };
  });

  const activeDropYCoords = sortedDropY.map((p) => scaleY(p.y));

  // ---------------------------------------------------------------------------
  // ANTI-COLLISION ENGINE 3: Bounded Multi-Tier Curve End Labels
  // ---------------------------------------------------------------------------
  interface CurveLabelLayout {
    curveId: string;
    color: string;
    shortLabel: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }

  const rawCurveLabels: CurveLabelLayout[] = visibleCurves
    .filter((c) => c.points.length > 0)
    .map((curve) => {
      const inBounds = clipPolylineToAxes(curve.points, axes);
      const sourcePts = inBounds.length > 0 ? inBounds : curve.points;
      const pos = curve.endLabelPosition || 'end';
      const anchorPt =
        pos === 'start'
          ? sourcePts[0]
          : pos === 'middle'
          ? sourcePts[Math.floor(sourcePts.length / 2)]
          : sourcePts[sourcePts.length - 1];

      const rawX = scaleX(anchorPt.x);
      const rawY = scaleY(anchorPt.y);
      const width = Math.max(30, curve.shortLabel.length * 8.5 + 12);
      const height = 18;

      // Clamp within viewport near the clipped visible border
      const clampedX = Math.max(padding.left + 4, Math.min(rawX + 8, svgWidth - width - 6));
      const clampedY = Math.max(padding.top + 14, Math.min(svgHeight - padding.bottom - 10, rawY + 4));

      return {
        curveId: curve.id,
        color: curve.color,
        shortLabel: curve.shortLabel,
        x: clampedX,
        y: clampedY,
        width,
        height
      };
    });

  // Separate curve labels vertically & horizontally if congested
  const curveLabels = [...rawCurveLabels].sort((a, b) => a.y - b.y);
  for (let i = 1; i < curveLabels.length; i++) {
    const prev = curveLabels[i - 1];
    const curr = curveLabels[i];
    if (Math.abs(curr.x - prev.x) < 48 && curr.y - prev.y < 21) {
      // If pushing down exceeds bottom bounds, push previous up or shift horizontally
      if (prev.y + 21 > svgHeight - padding.bottom - 16) {
        prev.y = Math.max(padding.top + 10, prev.y - 12);
        curr.y = Math.min(svgHeight - padding.bottom - 16, prev.y + 21);
        curr.x = Math.max(padding.left + 10, curr.x - 36); // Horizontal stagger tier
      } else {
        curr.y = prev.y + 21;
      }
    }
  }

  return (
    <div className="relative w-full bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden p-3 sm:p-4">
      {/* Chart Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-100">
        <h3 className="font-semibold text-slate-800 text-sm sm:text-base flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block"></span>
          {title}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {hoverCoord && (
            <div className="text-xs font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md border border-slate-200 shadow-2xs">
              {tr(axes.xLabel)}: {axes.xPrefix || ''}{hoverCoord.xVal.toFixed(1)}{axes.xSuffix || ''}
              {' | '}
              {tr(axes.yLabel)}: {axes.yPrefix || ''}{hoverCoord.yVal.toFixed(1)}{axes.ySuffix || ''}
            </div>
          )}
          {domain.expanded && (
            <div className="text-[10px] font-semibold bg-amber-50 text-amber-700 px-2 py-1 rounded-md border border-amber-200">
              {tr({ en: 'Axes expanded to show all content', zh: '坐标轴已自动扩展以显示全部内容' })}
            </div>
          )}
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="w-full aspect-[4/3] max-h-[520px]">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-full select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverCoord(null)}
          role="img"
          aria-label={title}
        >
          <defs>
            {/* Arrowhead marker for axes */}
            <marker
              id={axisArrowId}
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#64748b" />
            </marker>

            {/* Accessibility Patterns for Welfare Areas */}
            <pattern id={patDiagonalLeftId} width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#d97706" strokeWidth="2" opacity="0.45" />
            </pattern>
            <pattern id={patDiagonalRightId} width="8" height="8" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#2563eb" strokeWidth="2" opacity="0.4" />
            </pattern>
            <pattern id={patCrossId} width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 0 0 L 10 10 M 10 0 L 0 10" stroke="#ef4444" strokeWidth="1.5" opacity="0.5" />
            </pattern>
            <pattern id={patDotsId} width="8" height="8" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="1.5" fill="#059669" opacity="0.55" />
            </pattern>
            <clipPath id={clipId}>
              <rect x={padding.left} y={padding.top} width={plotWidth} height={plotHeight} />
            </clipPath>
          </defs>

          {/* Grid Lines */}
          {layerVisibility.showGrid && (
            <g className="grid-lines" opacity="0.32">
              {xTicks.map((x) => (
                <line
                  key={`grid-x-${x}`}
                  x1={scaleX(x)}
                  y1={padding.top}
                  x2={scaleX(x)}
                  y2={svgHeight - padding.bottom}
                  stroke="#cbd5e1"
                  strokeWidth="1"
                  strokeDasharray="3,3"
                />
              ))}
              {yTicks.map((y) => (
                <line
                  key={`grid-y-${y}`}
                  x1={padding.left}
                  y1={scaleY(y)}
                  x2={svgWidth - padding.right}
                  y2={scaleY(y)}
                  stroke="#cbd5e1"
                  strokeWidth="1"
                  strokeDasharray="3,3"
                />
              ))}
            </g>
          )}

          {/* Shaded Welfare Areas (Surpluses, DWL, Tax Revenue) */}
          {layerVisibility.showSurplus && (
            <g className="welfare-areas" clipPath={`url(#${clipId})`}>
              {visibleShadedAreas.map((area) => {
                const pathString = pointsToSvgPath(area.points) + ' Z';
                let patternUrl = undefined;
                if (area.pattern === 'diagonal-left') patternUrl = `url(#${patDiagonalLeftId})`;
                else if (area.pattern === 'diagonal-right') patternUrl = `url(#${patDiagonalRightId})`;
                else if (area.pattern === 'cross') patternUrl = `url(#${patCrossId})`;
                else if (area.pattern === 'dots') patternUrl = `url(#${patDotsId})`;

                return (
                  <g key={`area-${area.id}`}>
                    <path
                      d={pathString}
                      fill={area.fill}
                      fillOpacity={area.opacity || 0.25}
                      stroke={area.fill}
                      strokeWidth="1"
                      strokeOpacity="0.6"
                    />
                    {patternUrl && (
                      <path
                        d={pathString}
                        fill={patternUrl}
                        pointerEvents="none"
                      />
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* Equilibrium Drop Lines & Anti-Collision Axis Badges */}
          {layerVisibility.showDropLines && (
            <g className="drop-lines">
              {visiblePoints.map((pt) => {
                if (!pt.showDropLines) return null;
                const sx = scaleX(pt.x);
                const sy = scaleY(pt.y);
                const axisY = svgHeight - padding.bottom;
                const axisX = padding.left;

                const xCfg = dropXConfig[pt.id] || { tier: 0, yPos: axisY + 16, sx };
                const yShiftOffset = dropYConfig[pt.id]?.yShift || 0;

                return (
                  <g key={`dropline-${pt.id}`} opacity="0.85">
                    {/* Vertical drop line to X-axis */}
                    <line
                      x1={sx}
                      y1={sy}
                      x2={sx}
                      y2={axisY}
                      stroke={pt.color || '#64748b'}
                      strokeWidth="1.5"
                      strokeDasharray="4,4"
                    />
                    {/* Horizontal drop line to Y-axis */}
                    <line
                      x1={sx}
                      y1={sy}
                      x2={axisX}
                      y2={sy}
                      stroke={pt.color || '#64748b'}
                      strokeWidth="1.5"
                      strokeDasharray="4,4"
                    />

                    {/* Tier connector tick if staggered below */}
                    {xCfg.tier === 1 && (
                      <line
                        x1={sx}
                        y1={axisY + 4}
                        x2={sx}
                        y2={xCfg.yPos - 11}
                        stroke={pt.color || '#64748b'}
                        strokeWidth="1"
                        strokeDasharray="2,2"
                      />
                    )}

                    {/* Anti-collision value badge on X-axis */}
                    {pt.xLabel && (
                      <g transform={`translate(${sx}, ${xCfg.yPos})`}>
                        <rect
                          x={-(pt.xLabel.length * 6.5) / 2 - 4}
                          y="-11"
                          width={pt.xLabel.length * 6.5 + 8}
                          height="15"
                          rx="3"
                          fill="#f8fafc"
                          stroke="#cbd5e1"
                          strokeWidth="1"
                        />
                        <text
                          x="0"
                          y="1"
                          textAnchor="middle"
                          className="text-[10.5px] font-mono font-semibold fill-slate-800"
                        >
                          {pt.xLabel}
                        </text>
                      </g>
                    )}

                    {/* Anti-collision value badge on Y-axis */}
                    {pt.yLabel && (
                      <g transform={`translate(${axisX - 8}, ${sy + 4 + yShiftOffset})`}>
                        <rect
                          x={-(pt.yLabel.length * 6.5) - 6}
                          y="-11"
                          width={pt.yLabel.length * 6.5 + 6}
                          height="15"
                          rx="3"
                          fill="#f8fafc"
                          stroke="#cbd5e1"
                          strokeWidth="1"
                        />
                        <text
                          x="-3"
                          y="1"
                          textAnchor="end"
                          className="text-[10.5px] font-mono font-semibold fill-slate-800"
                        >
                          {pt.yLabel}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* Economic Curves */}
          <g className="economic-curves" clipPath={`url(#${clipId})`}>
            {visibleCurves.map((curve) => {
              const pathD = pointsToSvgPath(curve.points);

              return (
                <path
                  key={`curve-${curve.id}`}
                  d={pathD}
                  fill="none"
                  stroke={curve.color}
                  strokeWidth={curve.strokeWidth || 3}
                  strokeDasharray={curve.strokeDasharray || 'none'}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}

          </g>

          {/* Anti-collision clamped Curve End Labels */}
          <g className="curve-labels">
            {curveLabels.map((lbl) => (
              <g
                key={`curve-label-${lbl.curveId}`}
                transform={`translate(${lbl.x}, ${lbl.y})`}
                className="cursor-default"
              >
                <rect
                  x="-2"
                  y="-12"
                  width={lbl.width}
                  height={lbl.height}
                  rx="4"
                  fill="#ffffff"
                  fillOpacity="0.94"
                  stroke={lbl.color}
                  strokeWidth="1.2"
                />
                <text
                  x="4"
                  y="1"
                  className="text-[11px] font-bold"
                  fill={lbl.color}
                >
                  {lbl.shortLabel}
                </text>
              </g>
            ))}
          </g>

          {/* Key Coordinate Points (Equilibria, Intersections) - ZERO FLICKER & NO TEXT COLLISION */}
          <g className="key-points">
            {pointLayouts.map((item) => (
              <g key={`pt-${item.pt.id}`} className="cursor-pointer">
                {/* Static Outer Halo (Zero Flicker / No Pulse) */}
                <circle
                  cx={item.sx}
                  cy={item.sy}
                  r="7.5"
                  fill={item.pt.color || '#059669'}
                  fillOpacity="0.16"
                  stroke={item.pt.color || '#059669'}
                  strokeWidth="1"
                  strokeOpacity="0.45"
                />
                {/* Core Crisp Dot */}
                <circle
                  cx={item.sx}
                  cy={item.sy}
                  r="4.2"
                  fill={item.pt.color || '#059669'}
                  stroke="#ffffff"
                  strokeWidth="2"
                />

                {/* Point Label with Clean Background Pill Badge */}
                <g className="point-badge">
                  <rect
                    x={item.rectX}
                    y={item.rectY}
                    width={item.badgeWidth}
                    height={item.badgeHeight}
                    rx="4"
                    fill="#ffffff"
                    fillOpacity="0.92"
                    stroke="#e2e8f0"
                    strokeWidth="1"
                  />
                  <text
                    x={item.tx}
                    y={item.ty}
                    textAnchor={item.anchor}
                    className="text-[11.5px] font-bold fill-slate-800 select-none"
                  >
                    {item.pt.shortLabel}
                  </text>
                </g>
              </g>
            ))}
          </g>

          {/* Main X and Y Axes */}
          <g className="axes">
            {/* Y Axis line with arrow */}
            <line
              x1={padding.left}
              y1={svgHeight - padding.bottom}
              x2={padding.left}
              y2={padding.top - 12}
              stroke="#334155"
              strokeWidth="2"
              markerEnd={`url(#${axisArrowId})`}
            />
            {/* X Axis line with arrow */}
            <line
              x1={padding.left}
              y1={svgHeight - padding.bottom}
              x2={svgWidth - padding.right + 18}
              y2={svgHeight - padding.bottom}
              stroke="#334155"
              strokeWidth="2"
              markerEnd={`url(#${axisArrowId})`}
            />

            {/* Y Axis Tick Marks & Numbers (with collision suppression and stride) */}
            {yTicks.map((y, index) => {
              const sy = scaleY(y);
              const isSuppressedY =
                layerVisibility.showDropLines && activeDropYCoords.some((by) => Math.abs(by - sy) < 18);
              const lastYCoord = scaleY(yTicks[yTicks.length - 1]);
              const isNearLastY = index < yTicks.length - 1 && Math.abs(lastYCoord - sy) < 18;
              const showYLabel =
                !isSuppressedY &&
                (index === yTicks.length - 1 ||
                  (index % yTickLabelStride === 0 && (index === 0 || yTickLabelStride === 1 || !isNearLastY)));
              return (
                <g key={`tick-y-${y}`} transform={`translate(${padding.left}, ${sy})`}>
                  <line x1="-5" y1="0" x2="0" y2="0" stroke="#334155" strokeWidth="1.5" />
                  {showYLabel && (
                    <text
                      x="-8"
                      y="4"
                      textAnchor="end"
                      className="text-[10px] font-mono fill-slate-500"
                    >
                      {axes.yPrefix || ''}{y}{axes.ySuffix || ''}
                    </text>
                  )}
                </g>
              );
            })}

            {/* X Axis Tick Marks & Numbers (with collision suppression) */}
            {xTicks.map((x, index) => {
              const sx = scaleX(x);
              const isSuppressedX =
                layerVisibility.showDropLines && activeDropXCoords.some((bx) => Math.abs(bx - sx) < 24);
              const lastXCoord = scaleX(xTicks[xTicks.length - 1]);
              const isNearLastX = index < xTicks.length - 1 && Math.abs(lastXCoord - sx) < 30;
              const showXLabel =
                !isSuppressedX &&
                (index === xTicks.length - 1 ||
                  (index % xTickLabelStride === 0 && (index === 0 || xTickLabelStride === 1 || !isNearLastX)));
              return (
                <g key={`tick-x-${x}`} transform={`translate(${sx}, ${svgHeight - padding.bottom})`}>
                  <line x1="0" y1="0" x2="0" y2="5" stroke="#334155" strokeWidth="1.5" />
                  {showXLabel && (
                    <text
                      x="0"
                      y="18"
                      textAnchor="middle"
                      className="text-[10px] font-mono fill-slate-500"
                    >
                      {axes.xPrefix || ''}{x}{axes.xSuffix || ''}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Y Axis Title (Elevated and offset from arrow tip) */}
            <text
              x={padding.left + 12}
              y={padding.top - 16}
              textAnchor="start"
              className="text-xs font-semibold fill-slate-800"
            >
              {tr(axes.yLabel)}
            </text>

            {/* X Axis Title (Centered cleanly below axis ticks without right-edge clipping) */}
            <text
              x={padding.left + plotWidth / 2}
              y={svgHeight - 8}
              textAnchor="middle"
              className="text-xs font-semibold fill-slate-800"
            >
              {tr(axes.xLabel)}
            </text>
          </g>

          {/* Mouse Crosshair when hovering */}
          {hoverCoord && (
            <g pointerEvents="none" opacity="0.6">
              <line
                x1={hoverCoord.px}
                y1={padding.top}
                x2={hoverCoord.px}
                y2={svgHeight - padding.bottom}
                stroke="#0284c7"
                strokeWidth="1"
                strokeDasharray="2,2"
              />
              <line
                x1={padding.left}
                y1={hoverCoord.py}
                x2={svgWidth - padding.right}
                y2={hoverCoord.py}
                stroke="#0284c7"
                strokeWidth="1"
                strokeDasharray="2,2"
              />
              <circle cx={hoverCoord.px} cy={hoverCoord.py} r="3" fill="#0284c7" />
            </g>
          )}
        </svg>
      </div>

      {/* Accessible Curve & Area Legend */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <span className="font-semibold text-slate-500 uppercase tracking-wider text-[11px]">
          {language === 'zh' ? '图例：' : 'Legend:'}
        </span>
        {visibleCurves.map((curve) => {
          const isDashed = Boolean(curve.strokeDasharray && curve.strokeDasharray !== 'none');
          const borderStyle = curve.strokeDasharray?.startsWith('2') ? 'dotted' : 'dashed';
          return (
            <div key={`legend-curve-${curve.id}`} className="flex items-center gap-1.5">
              <span
                className="w-4 h-0.5 inline-block"
                style={{
                  backgroundColor: isDashed ? 'transparent' : curve.color,
                  borderTop: isDashed ? `2px ${borderStyle} ${curve.color}` : 'none'
                }}
              ></span>
              <span className="text-slate-700 font-medium">{tr(curve.name)}</span>
            </div>
          );
        })}
        {layerVisibility.showSurplus && visibleShadedAreas.map((area) => {
          const areaLabel = tr(area.label);
          const formattedVal = area.value !== undefined ? `${area.valuePrefix || ''}${area.value}${area.valueSuffix || ''}` : '';
          const alreadyHasVal = formattedVal && (areaLabel.includes(formattedVal) || (area.value !== undefined && areaLabel.includes(String(area.value))));
          return (
          <div key={`legend-area-${area.id}`} className="flex items-center gap-1.5">
            <span
              className="w-3.5 h-3.5 rounded border inline-block"
              style={{ backgroundColor: area.fill, borderColor: area.fill, opacity: 0.7 }}
            ></span>
            <span className="text-slate-700 font-medium">
              {areaLabel}
              {formattedVal && !alreadyHasVal ? ` (${formattedVal})` : ''}
            </span>
          </div>
          );
        })}
      </div>
    </div>
  );
};
