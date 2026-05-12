import { useState } from 'react';
import type { Route, TransitMode } from '../types';
import { isReachable, parseTime } from '../utils/transit';

const MODE_ICON: Record<TransitMode, string> = {
  subway: '🚇', bus: '🚌', walk: '🚶', taxi: '🚕',
};

const SUBWAY_COLOR: Record<string, string> = {
  '1호선': '#0052A4', '2호선': '#00A84D', '3호선': '#EF7C1C', '4호선': '#00A5DE',
  '5호선': '#996CAC', '6호선': '#CD7C2F', '7호선': '#747F00', '8호선': '#E6186C',
  '9호선': '#BDB092', '분당선': '#F5A200', '신분당선': '#D4003B',
};

function lineColor(mode: TransitMode, lineName: string): string {
  if (mode === 'subway') return SUBWAY_COLOR[lineName] ?? '#2563EB';
  if (mode === 'bus') return '#16A34A';
  return '#9CA3AF';
}

interface Props {
  route: Route;
  departureTime: string;
  isSelected: boolean;
  onSelect: () => void;
}

export function RouteCard({ route, departureTime, isSelected, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const reachable = isReachable(route, departureTime);
  const depMinutes = parseTime(departureTime);

  return (
    <article
      className={`route-card${isSelected ? ' selected' : ''}${!reachable ? ' unreachable' : ''}`}
    >
      {/* Summary row — click to select on map */}
      <div className="route-summary" onClick={onSelect}>
        <span className="route-duration">{route.totalDuration}분</span>

        {/* Segment color bar */}
        <div className="route-bar">
          {route.segments.map((seg, i) => (
            <div
              key={i}
              className="bar-seg"
              style={{
                flex: seg.duration,
                background: lineColor(seg.mode, seg.lineName),
                opacity: seg.mode === 'walk' ? 0.35 : 1,
              }}
              title={seg.lineName}
            />
          ))}
        </div>

        {route.effectiveLastDeparture && (
          <span className={`route-last${!reachable ? ' missed' : ''}`}>
            막차 {route.effectiveLastDeparture}
            {!reachable && <span className="missed-badge">⚠</span>}
          </span>
        )}
      </div>

      {/* Detail toggle */}
      <button
        className="detail-toggle"
        onClick={() => setExpanded((v) => !v)}
      >
        {expanded ? '접기 ▲' : '상세보기 ▼'}
      </button>

      {expanded && (
        <div className="route-detail">
          <ol className="segment-list">
            {route.segments.map((seg, i) => {
              const isBottleneck = route.bottleneck === seg;
              const segMissed = seg.lastDeparture != null && parseTime(seg.lastDeparture) < depMinutes;

              return (
                <li key={i} className={`segment${isBottleneck ? ' bottleneck' : ''}`}>
                  <span
                    className="seg-dot"
                    style={{ background: lineColor(seg.mode, seg.lineName) }}
                  />
                  <div className="seg-body">
                    <div className="seg-top">
                      <span className="seg-icon">{MODE_ICON[seg.mode]}</span>
                      <span className="seg-line">{seg.lineName}</span>
                      {seg.stopCount > 0 && (
                        <span className="seg-stops">{seg.stopCount}정거장</span>
                      )}
                      <span className="seg-dur">{seg.duration}분</span>
                    </div>
                    <div className="seg-stations">
                      {seg.from} → {seg.to}
                    </div>
                    <div className="seg-bottom">
                      {seg.lastDeparture && (
                        <span className={`seg-last${segMissed ? ' missed' : ''}`}>
                          막차 {seg.lastDeparture}
                        </span>
                      )}
                      {isBottleneck && <span className="bottleneck-tag">병목</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {!reachable && route.bottleneck && (
            <div className="alt-suggestion">
              <strong>{route.bottleneck.from}</strong> 이후 구간 막차 종료 — 택시 이용 필요
            </div>
          )}
        </div>
      )}
    </article>
  );
}
