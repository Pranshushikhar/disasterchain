import React, { useState } from 'react';

/**
 * DISASTERCHAIN SOURCE INTELLIGENCE & TRUST BADGE
 * Transparent provenance, confidence rating, and data freshness chip.
 */
export default function SourceBadge({
  source = 'DisasterChain assessment',
  confidence = 'High',
  updatedAt = '2m ago',
  isDemo = false,
  isOfficial = false,
  methodology = null,
  compact = false,
}) {
  const [showTooltip, setShowTooltip] = useState(false);

  const getSourceColor = () => {
    if (isDemo) return '#C69A3A'; // Yellow / Warning
    if (isOfficial) return '#5E8B68'; // Green / Verified
    return '#557C91'; // Atmospheric / Telemetry blue
  };

  const getConfidenceBadge = () => {
    switch (confidence?.toLowerCase()) {
      case 'high':
        return { label: 'CONF: HIGH', color: '#5E8B68' };
      case 'moderate':
        return { label: 'CONF: MOD', color: '#C69A3A' };
      case 'low':
        return { label: 'CONF: LOW', color: '#D66A35' };
      default:
        return { label: `CONF: ${confidence?.toUpperCase() || 'EST'}`, color: '#A49F93' };
    }
  };

  const confInfo = getConfidenceBadge();

  return (
    <div
      className={`dc-source-badge-wrap ${compact ? 'compact' : ''}`}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      role="region"
      aria-label="Source provenance and trust metadata"
    >
      <div className="dc-source-pill">
        <span
          className="dc-source-dot"
          style={{ backgroundColor: getSourceColor() }}
        />
        <span className="dc-source-label">
          {isDemo ? 'SAMPLE DATA' : source.toUpperCase()}
        </span>
        <span className="dc-source-divider">·</span>
        <span className="dc-source-conf" style={{ color: confInfo.color }}>
          {confInfo.label}
        </span>
        <span className="dc-source-divider">·</span>
        <span className="dc-source-time">{updatedAt}</span>
      </div>

      {showTooltip && (
        <div className="dc-source-popover" role="tooltip">
          <div className="popover-title">
            {isOfficial ? 'OFFICIAL EXTERNAL SIGNAL' : 'DISASTERCHAIN ASSESSMENT'}
          </div>
          <p className="popover-body">
            {methodology ||
              (isDemo
                ? 'Simulated environment event for operational rehearsal. Not a live civilian emergency signal.'
                : isOfficial
                ? 'Aggregated directly from authoritative external provider feeds.'
                : 'Synthesized by DisasterChain numerical telemetry and local sensory inputs.')}
          </p>
          <div className="popover-meta">
            <span>DisasterChain Confidence: {confidence}</span>
            <span>Refreshed: {updatedAt}</span>
            {isDemo && <span className="demo-tag">DEMO / NOT OFFICIAL</span>}
          </div>
        </div>
      )}

      <style>{`
        .dc-source-badge-wrap {
          position: relative;
          display: inline-flex;
          align-items: center;
          font-family: var(--font-mono, "JetBrains Mono", monospace);
          font-size: 0.68rem;
          color: var(--dc-text-secondary, #65706B);
          user-select: none;
        }

        .dc-source-pill {
          display: inline-flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.35rem;
          background: var(--dc-surface-2, #EFE9DC);
          border: 1px solid var(--border-medium, rgba(30, 39, 37, 0.14));
          padding: 0.22rem 0.6rem;
          border-radius: 999px;
          cursor: pointer;
          transition: border-color 0.15s ease, background-color 0.15s ease;
        }

        .dc-source-badge-wrap:hover .dc-source-pill {
          background: var(--dc-elevated, #FFFDF8);
          border-color: var(--dc-earth-green, #496B5A);
        }

        .dc-source-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          flex-shrink: 0;
        }

        .dc-source-label {
          font-weight: 700;
          color: var(--dc-text, #1E2725);
          letter-spacing: 0.03em;
        }

        .dc-source-divider {
          color: var(--dc-text-muted, #8C938E);
        }

        .dc-source-conf {
          font-weight: 700;
        }

        .dc-source-time {
          color: var(--dc-text-secondary, #65706B);
        }

        .dc-source-badge-wrap.compact .dc-source-pill {
          padding: 0.18rem 0.55rem;
          font-size: 0.66rem;
        }

        .dc-source-popover {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          z-index: 1000;
          width: 260px;
          background: var(--dc-elevated, #FFFDF8);
          border: 1px solid var(--border-medium, rgba(30, 39, 37, 0.16));
          border-radius: 8px;
          padding: 0.7rem;
          box-shadow: var(--shadow-md, 0 8px 24px rgba(30, 39, 37, 0.12));
          pointer-events: none;
          animation: popoverFadeIn 0.15s ease-out;
        }

        .popover-title {
          font-size: 0.65rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: var(--dc-clay, #B86F52);
          margin-bottom: 0.25rem;
        }

        .popover-body {
          font-family: var(--font-main, -apple-system, sans-serif);
          font-size: 0.74rem;
          line-height: 1.4;
          color: var(--dc-text, #1E2725);
          margin: 0 0 0.45rem 0;
        }

        .popover-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          font-size: 0.64rem;
          color: var(--dc-text-secondary, #65706B);
          border-top: 1px solid var(--border-subtle, rgba(30, 39, 37, 0.08));
          padding-top: 0.35rem;
        }

        .demo-tag {
          color: var(--dc-warning, #C38A35);
          font-weight: 700;
        }

        @keyframes popoverFadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
