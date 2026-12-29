// Central tuning values from the HIGHWAY RACING physics guide.
// Step 1 is active now. Later-step values are stored here for their own steps.
export const GAME_SETTINGS = Object.freeze({
  speed: {
    topSpeedKmh: 240,
    throttleAccelerationMps2: 6,
    brakeDecelerationMps2: 9,
    coastDecelerationMps2: 1
  },
  steering: {
    minimum: -1,
    maximum: 1,
    reachFullInputSeconds: 0.25,
    returnToCenterSeconds: 0.18,
    maximumSidewaysSpeedMps: 7,
    sidewaysSpeedReferenceKmh: 100,
    maximumNoseAngleDegrees: 8,
    maximumFrontWheelAngleDegrees: 20,
    wheelbaseMeters: 2.7,
    maximumLateralAccelerationMps2: 8.5,
    yawResponse: 6.5,
    laneAssistHeadingGain: 1.35,
    laneAssistOffsetGain: 0.06,
    roadHalfWidthMeters: 6.5,
    roadEdgeMarginMeters: 1.05
  },
  body: {
    pitchMultiplier: 0.35,
    pitchLimitDownDegrees: -3.5,
    pitchLimitUpDegrees: 2.5,
    rollMultiplier: 0.15,
    rollLimitDegrees: 4,
    springStrength: 90,
    springDamping: 14,
    frontWheelMaximumAngleDegrees: 20
  },
  camera: {
    minimumFovDegrees: 60,
    maximumFovDegrees: 75
  },
  traffic: {
    laneCount: 4,
    laneWidthMeters: 3.5,
    spawnMinimumMeters: 200,
    spawnMaximumMeters: 300,
    removeBehindMeters: 50,
    desiredSpeedMinimumKmh: 70,
    desiredSpeedMaximumKmh: 130,
    idmMinimumGapMeters: 2,
    idmTimeHeadwaySeconds: 1.6,
    idmAccelerationMps2: 1.5,
    idmComfortableBrakeMps2: 2.5,
    idmMaximumBrakeMps2: 8,
    mobilSafeFollowerBrakeMps2: 4,
    mobilPoliteness: 0.3,
    mobilMinimumAdvantageMps2: 0.1,
    laneCheckIntervalSeconds: 60,
    indicatorBeforeLaneChangeSeconds: 1,
    laneChangeDurationSeconds: 2,
    laneChangeCooldownSeconds: 60
  },
  scoring: {
    closeOvertakeBonus: 1
  }
});
