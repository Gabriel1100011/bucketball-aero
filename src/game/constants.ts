export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 540;

export const FIXED_DT_MS = 1000 / 60;
export const SUBSTEPS = 2;
export const SUBSTEP_DT_MS = FIXED_DT_MS / SUBSTEPS;

export const GRAVITY_Y = 1.0;
export const GRAVITY_SCALE = 0.001;

export const BALL_RADIUS = 16;
export const BALL_SELECT_RADIUS = 32;
export const BALL_FRICTION_AIR = 0.005;

export const DEFAULT_BUCKET_WIDTH = 78;
export const DEFAULT_BUCKET_HEIGHT = 66;
export const BUCKET_WALL_THICKNESS = 10;

export const MIN_DRAG_PX = 12;
export const MAX_DRAG_PX = 160;

// In pixels per 60Hz frame
export const MIN_LAUNCH_SPEED = 2.8;
export const MAX_LAUNCH_SPEED = 18.5;

export const TRAJECTORY_MAX_FRAMES = 30;
export const TRAJECTORY_MAX_ARC_LENGTH = 235;
export const TRAJECTORY_DOT_SPACING = 22;
export const TRAJECTORY_MAX_DOTS = 10;
export const TRAJECTORY_START_OFFSET = BALL_RADIUS + 14;

export const SETTLE_SPEED_SUBSTEP = 0.14;
export const SETTLE_ANGULAR_SUBSTEP = 0.03;
export const SETTLE_FRAMES_REQUIRED = 22;

export const BUCKET_DWELL_MS = 400;
export const EJECT_COOLDOWN_MS = 380;

// In pixels per 60Hz frame
export const EJECT_UP_SPEED = 12.2;
export const EJECT_LATERAL_SPEED = 4.8;

// In pixels per 60Hz frame
export const BUMPER_MIN_SPEED = 6.5;
export const BUMPER_MAX_SPEED = 12.8;
export const BUMPER_BOOST_FACTOR = 1.18;

export const OOB_BOTTOM_MARGIN = 70;
export const OOB_SIDE_MARGIN = 90;
