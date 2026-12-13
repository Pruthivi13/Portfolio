/**
 * Centralized tunable configuration for the global interactive background motion system.
 * Values are expressed in CSS pixels and milliseconds for device-independent behavior.
 */
export const INTERACTIVE_MOTION_CONFIG = {
  // Localized pointer distortion
  desktopRadiusPx: 145,
  touchRadiusPx: 90,
  desktopDisplacementPx: 13,
  touchDisplacementPx: 9,
  desktopStrength: 1.0,
  touchStrength: 0.78,

  // Frame-rate-independent exponential smoothing rates (1 / seconds)
  pointerFollowRate: 12.0,
  strengthAttackRate: 14.0,
  strengthReleaseRate: 5.5,
  idleCutoff: 0.002,

  // Subtle local contrast lift along distortion & ripple wavefronts
  pointerContrastLift: 0.12,
  rippleContrastLift: 0.2,

  // Click / tap ripple behavior
  maxConcurrentRipples: 3,
  desktopRippleDurationMs: 740,
  touchRippleDurationMs: 650,
  desktopRippleMaxRadiusPx: 190,
  touchRippleMaxRadiusPx: 145,
  desktopRippleDisplacementPx: 11,
  touchRippleDisplacementPx: 8.5,
  desktopRippleIntensity: 0.9,
  touchRippleIntensity: 0.8,

  // Tap vs scroll / drag discrimination
  mouseTapMaxMovePx: 10,
  touchTapMaxMovePx: 14,
  tapMaxDurationMs: 450,

  // Performance caps
  compactBreakpointPx: 768,
  compactMaxDpr: 1.0,
  desktopMaxDpr: 1.5,
};

/**
 * Resolve interaction tuning for the current pointer type and viewport width.
 */
export function getInteractionProfile(pointerType, viewportWidth = 1200) {
  const isTouchInput = pointerType === 'touch' || viewportWidth < INTERACTIVE_MOTION_CONFIG.compactBreakpointPx;
  if (isTouchInput) {
    return {
      isTouchInput: true,
      radiusPx: INTERACTIVE_MOTION_CONFIG.touchRadiusPx,
      displacementPx: INTERACTIVE_MOTION_CONFIG.touchDisplacementPx,
      targetStrength: INTERACTIVE_MOTION_CONFIG.touchStrength,
      rippleDurationMs: INTERACTIVE_MOTION_CONFIG.touchRippleDurationMs,
      rippleMaxRadiusPx: INTERACTIVE_MOTION_CONFIG.touchRippleMaxRadiusPx,
      rippleDisplacementPx: INTERACTIVE_MOTION_CONFIG.touchRippleDisplacementPx,
      rippleIntensity: INTERACTIVE_MOTION_CONFIG.touchRippleIntensity,
    };
  }

  return {
    isTouchInput: false,
    radiusPx: INTERACTIVE_MOTION_CONFIG.desktopRadiusPx,
    displacementPx: INTERACTIVE_MOTION_CONFIG.desktopDisplacementPx,
    targetStrength: INTERACTIVE_MOTION_CONFIG.desktopStrength,
    rippleDurationMs: INTERACTIVE_MOTION_CONFIG.desktopRippleDurationMs,
    rippleMaxRadiusPx: INTERACTIVE_MOTION_CONFIG.desktopRippleMaxRadiusPx,
    rippleDisplacementPx: INTERACTIVE_MOTION_CONFIG.desktopRippleDisplacementPx,
    rippleIntensity: INTERACTIVE_MOTION_CONFIG.desktopRippleIntensity,
  };
}
