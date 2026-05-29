import { useEffect, useMemo, useRef, useState } from "react";

const SERVICE_UUID = "12345678-1234-5678-1234-56789abcdef0";
const NOTIFY_CHARACTERISTIC_UUID = "12345678-1234-5678-1234-56789abcdef1";
const LOGO_PATH = "/logo.png";
const BLE_TEXT_DECODER = new TextDecoder("utf-8");

const EQUIPMENT_OPTIONS = [
  {
    id: "dumbbell",
    name: "Dumbbell",
    description: "Dumbbell-focused exercises and sessions.",
    color: "#2f9e44",
    accent: "btn-green",
    image: "/machines/dumbell.jpg",
  },
  {
    id: "barbell",
    name: "Barbell",
    description: "Barbell-focused exercises and sessions.",
    color: "#1864ab",
    accent: "btn-main",
    image: "/machines/barbell.jpg",
  },
];

const EXERCISES = [
  { id: "squats", equipment: "barbell", name: "Squats", description: "Lower-body compound squat pattern.", color: "#2f9e44", accent: "btn-green", image: "/exercises/barbell/squats.jpg" },
  { id: "deadlifts", equipment: "barbell", name: "Deadlifts", description: "Posterior chain hinge lift.", color: "#087f5b", accent: "btn-main", image: "/exercises/barbell/deadlifts.jpg" },
  { id: "skull_crushers", equipment: "barbell", name: "Skull Crushers", description: "Triceps extension isolation.", color: "#9c36b5", accent: "btn-purple", image: "/exercises/barbell/skull_crushers.jpg" },
  { id: "good_mornings", equipment: "barbell", name: "Good Mornings", description: "Hip-hinge with spinal control.", color: "#1864ab", accent: "btn-main", image: "/exercises/barbell/good_mornings.jpg" },
  { id: "clean_jerk_snatch", equipment: "barbell", name: "Clean, Jerk & Snatch", description: "Olympic explosive full-body movement.", color: "#d9480f", accent: "btn-main", image: "/exercises/barbell/clean_jerk_snatch.jpg" },
  { id: "overhead_press", equipment: "barbell", name: "Overhead Press", description: "Vertical press for shoulders/triceps.", color: "#0b7285", accent: "btn-main", image: "/exercises/barbell/overhead_press.jpg" },
  { id: "romanian_deadlifts", equipment: "barbell", name: "Romanian Deadlifts", description: "Hamstring-focused hinge variation.", color: "#2b8a3e", accent: "btn-green", image: "/exercises/barbell/romanian_deadlifts.jpg" },
  { id: "bent_over_rows", equipment: "barbell", name: "Bent-Over Rows", description: "Horizontal pull from hinge stance.", color: "#1c7ed6", accent: "btn-main", image: "/exercises/barbell/bent_over_rows.jpg" },
  { id: "walking_lunges", equipment: "barbell", name: "Walking Lunges", description: "Alternating forward lunge steps.", color: "#099268", accent: "btn-green", image: "/exercises/barbell/walking_lunges.jpg" },
  { id: "lunges", equipment: "barbell", name: "Lunges", description: "Single-leg lunge stability work.", color: "#12b886", accent: "btn-green", image: "/exercises/barbell/lunges.jpg" },
  { id: "bulgarian_split_squat", equipment: "barbell", name: "Bulgarian Split Squat", description: "Rear-foot elevated split squat.", color: "#3b5bdb", accent: "btn-main", image: "/exercises/barbell/bulgarian_split_squat.jpg" },
  { id: "reverse_lunges", equipment: "barbell", name: "Reverse Lunges", description: "Backward stepping lunge pattern.", color: "#15aabf", accent: "btn-main", image: "/exercises/barbell/reverse_lunges.jpg" },
  { id: "chest_supported_row", equipment: "barbell", name: "Chest-Supported Row", description: "Supported horizontal pulling.", color: "#1971c2", accent: "btn-main", image: "/exercises/barbell/chest_supported_row.jpg" },
  { id: "bicep_curl", equipment: "dumbbell", name: "Bicep Curl", description: "Elbow flexion arm isolation.", color: "#37b24d", accent: "btn-green", image: "/exercises/dumbbell/bicep_curl.jpg" },
  { id: "cross_body_hammer_curl", equipment: "dumbbell", name: "Cross Body Hammer Curl", description: "Neutral-grip curl across the torso.", color: "#2f9e44", accent: "btn-green", image: "/exercises/dumbbell/cross_body_hammer_curl.jpg" },
  { id: "shoulder_press", equipment: "dumbbell", name: "Shoulder Press", description: "Dumbbell overhead press for shoulders.", color: "#0b7285", accent: "btn-main", image: "/exercises/dumbbell/shoulder_press.jpg" },
  { id: "goblet_squat", equipment: "dumbbell", name: "Goblet Squat", description: "Front-loaded squat with one dumbbell.", color: "#2f9e44", accent: "btn-green", image: "/exercises/dumbbell/goblet_squat.jpg" },
  { id: "hip_thrust", equipment: "barbell", name: "Hip Thrust", description: "Glute-dominant hip extension.", color: "#0ca678", accent: "btn-green", image: "/exercises/barbell/hip_thrust.jpg" },
  { id: "flat_bench_press", equipment: "barbell", name: "Flat Bench Press", description: "Horizontal press on flat bench.", color: "#ae3ec9", accent: "btn-purple", image: "/exercises/barbell/flat_bench_press.jpg" },
  { id: "incline_press", equipment: "barbell", name: "Incline Press", description: "Upper-chest pressing angle.", color: "#7b2cbf", accent: "btn-purple", image: "/exercises/barbell/incline_press.jpg" },
  { id: "decline_press", equipment: "barbell", name: "Decline Press", description: "Lower-chest pressing angle.", color: "#862e9c", accent: "btn-purple", image: "/exercises/barbell/decline_press.jpg" },
];

const DECODER_OPTIONS = [
  { value: "ble_runner_65", label: "BLE Runner 65-byte packet (<6fiI5BHB24sB)" },
  { value: "f32x6", label: "6 x float32 (ax..gz)" },
  { value: "u32_f32x6", label: "uint32 ts + 6 x float32" },
  { value: "i16x6_div1000", label: "6 x int16 / 1000" },
  { value: "u32_i16x6_div1000", label: "uint32 ts + 6 x int16 / 1000" },
];

const CHART_SERIES = [
  { key: "ax", label: "ax", color: "#16a34a" },
  { key: "ay", label: "ay", color: "#0ea5e9" },
  { key: "az", label: "az", color: "#2563eb" },
  { key: "gx", label: "gx", color: "#f59e0b" },
  { key: "gy", label: "gy", color: "#ef4444" },
  { key: "gz", label: "gz", color: "#a855f7" },
];

const HISTORY_SIGNAL_SERIES = [
  { key: "ax", label: "Accel X", color: "#16a34a" },
  { key: "ay", label: "Accel Y", color: "#0ea5e9" },
  { key: "az", label: "Accel Z", color: "#2563eb" },
  { key: "gx", label: "Gyro X", color: "#f59e0b" },
  { key: "gy", label: "Gyro Y", color: "#ef4444" },
  { key: "gz", label: "Gyro Z", color: "#a855f7" },
];

const SEX_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const ACTIVITY_LEVEL_OPTIONS = [
  { value: "sedentary", label: "Sedentary" },
  { value: "light", label: "Lightly Active" },
  { value: "moderate", label: "Moderately Active" },
  { value: "very_active", label: "Very Active" },
  { value: "athlete", label: "Athlete" },
];

const EXPERIENCE_LEVEL_OPTIONS = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const GOAL_OPTIONS = [
  { value: "fat_loss", label: "Fat Loss" },
  { value: "muscle_gain", label: "Muscle Gain" },
  { value: "strength", label: "Strength" },
  { value: "endurance", label: "Endurance" },
  { value: "general_fitness", label: "General Fitness" },
  { value: "rehab", label: "Rehab / Return to Training" },
];

const HISTORY_SESSIONS_PER_PAGE = 6;

function nowMicro() {
  return Date.now() * 1000;
}

function decodeBleRunner65(dataView) {
  const out = [];
  const little = true;
  const stride = 65;
  const isValidTime = (time) => {
    if (!time) {
      return false;
    }
    const { year, month, date, hours, minutes, seconds } = time;
    const timeBounds = hours <= 23 && minutes <= 59 && seconds <= 59;
    const dateBounds = month >= 1 && month <= 12 && date >= 1 && date <= 31;
    const yearBounds = (year >= 2000 && year <= 2100) || year === 0;
    return timeBounds && dateBounds && yearBounds;
  };
  for (let off = 0; off + stride <= dataView.byteLength; off += stride) {
    // Keep core IMU/timestamp alignment as originally decoded.
    const ax = dataView.getFloat32(off + 0, little);
    const ay = dataView.getFloat32(off + 4, little);
    const az = dataView.getFloat32(off + 8, little);
    const gx = dataView.getFloat32(off + 12, little);
    const gy = dataView.getFloat32(off + 16, little);
    const gz = dataView.getFloat32(off + 20, little);
    const battery = dataView.getInt32(off + 24, little);
    const device_timestamp_ms = dataView.getUint32(off + 28, little);
    const hours = dataView.getUint8(off + 32);
    const minutes = dataView.getUint8(off + 33);
    const seconds = dataView.getUint8(off + 34);
    const date = dataView.getUint8(off + 35);
    const month = dataView.getUint8(off + 36);
    const year = dataView.getUint16(off + 37, little);

    // Decode user fields using the shifted alignment that matches weight/machine_id.
    const userOff = off + 1;
    const weight = dataView.getUint8(userOff + 39);
    const machine_id = dataView.getUint8(userOff + 40);
    const userNameBytes = new Uint8Array(dataView.buffer, dataView.byteOffset + userOff + 41, 23);
    const user_name = BLE_TEXT_DECODER.decode(userNameBytes).replace(/\0/g, "").trim() || null;

    out.push({
      ts_micro: device_timestamp_ms > 0 ? Number(device_timestamp_ms) * 1000 : nowMicro(),
      ax,
      ay,
      az,
      gx,
      gy,
      gz,
      battery,
      device_timestamp_ms,
      device_time: { year, month, date, hours, minutes, seconds },
      weight,
      machine_id,
      user_name,
    });
  }
  return out;
}

function decodePacket(dataView, format) {
  const out = [];
  const little = true;

  if (format === "ble_runner_65") {
    return decodeBleRunner65(dataView);
  }

  if (format === "f32x6") {
    const stride = 24;
    for (let off = 0; off + stride <= dataView.byteLength; off += stride) {
      out.push({
        ts_micro: nowMicro(),
        ax: dataView.getFloat32(off + 0, little),
        ay: dataView.getFloat32(off + 4, little),
        az: dataView.getFloat32(off + 8, little),
        gx: dataView.getFloat32(off + 12, little),
        gy: dataView.getFloat32(off + 16, little),
        gz: dataView.getFloat32(off + 20, little),
      });
    }
  }

  if (format === "u32_f32x6") {
    const stride = 28;
    for (let off = 0; off + stride <= dataView.byteLength; off += stride) {
      out.push({
        ts_micro: Number(dataView.getUint32(off + 0, little)) * 1000,
        ax: dataView.getFloat32(off + 4, little),
        ay: dataView.getFloat32(off + 8, little),
        az: dataView.getFloat32(off + 12, little),
        gx: dataView.getFloat32(off + 16, little),
        gy: dataView.getFloat32(off + 20, little),
        gz: dataView.getFloat32(off + 24, little),
      });
    }
  }

  if (format === "i16x6_div1000") {
    const stride = 12;
    for (let off = 0; off + stride <= dataView.byteLength; off += stride) {
      out.push({
        ts_micro: nowMicro(),
        ax: dataView.getInt16(off + 0, little) / 1000,
        ay: dataView.getInt16(off + 2, little) / 1000,
        az: dataView.getInt16(off + 4, little) / 1000,
        gx: dataView.getInt16(off + 6, little) / 1000,
        gy: dataView.getInt16(off + 8, little) / 1000,
        gz: dataView.getInt16(off + 10, little) / 1000,
      });
    }
  }

  if (format === "u32_i16x6_div1000") {
    const stride = 16;
    for (let off = 0; off + stride <= dataView.byteLength; off += stride) {
      out.push({
        ts_micro: Number(dataView.getUint32(off + 0, little)) * 1000,
        ax: dataView.getInt16(off + 4, little) / 1000,
        ay: dataView.getInt16(off + 6, little) / 1000,
        az: dataView.getInt16(off + 8, little) / 1000,
        gx: dataView.getInt16(off + 10, little) / 1000,
        gy: dataView.getInt16(off + 12, little) / 1000,
        gz: dataView.getInt16(off + 14, little) / 1000,
      });
    }
  }

  return out;
}

function makePolylinePoints(values, minVal, maxVal, width, height) {
  if (!values || values.length < 2) {
    return "";
  }
  const span = Math.max(maxVal - minVal, 1e-6);
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((v - minVal) / span) * height;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

function formatExerciseLabel(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return "-";
  }
  return raw.replace(/_/g, " ").replace(/\s+/g, " ").trim();
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max, decimals = 3) {
  const value = Math.random() * (max - min) + min;
  return Number(value.toFixed(decimals));
}

function randomMacAddress() {
  const bytes = Array.from({ length: 6 }, () => randomInt(0, 255));
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join(":").toUpperCase();
}

function randomTimeString() {
  const hh = String(randomInt(0, 23)).padStart(2, "0");
  const mm = String(randomInt(0, 59)).padStart(2, "0");
  const ss = String(randomInt(0, 59)).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function randomIoTRecord(dateStr) {
  return {
    IotDataID: (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    DeviceID: randomMacAddress(),
    time: randomTimeString(),
    Date: dateStr,
    motion_pattern: {
      acceleration: {
        x: randomFloat(-12, 12),
        y: randomFloat(-12, 12),
        z: randomFloat(-12, 12),
      },
      gyro: {
        x: randomFloat(-5, 5),
        y: randomFloat(-5, 5),
        z: randomFloat(-5, 5),
      },
    },
  };
}

export default function App() {
  const [authMode, setAuthMode] = useState("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authFullName, setAuthFullName] = useState("");
  const [authAge, setAuthAge] = useState("");
  const [authSex, setAuthSex] = useState("");
  const [authHeightCm, setAuthHeightCm] = useState("");
  const [authWeightKg, setAuthWeightKg] = useState("");
  const [authActivityLevel, setAuthActivityLevel] = useState("");
  const [authExperienceLevel, setAuthExperienceLevel] = useState("");
  const [authGoal, setAuthGoal] = useState("");
  const [authInjuries, setAuthInjuries] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authToken, setAuthToken] = useState(() => localStorage.getItem("auth_token") || "");
  const [currentUser, setCurrentUser] = useState(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    age: "",
    sex: "",
    height_cm: "",
    weight_kg: "",
    activity_level: "",
    experience_level: "",
    goal: "",
    injuries: "",
  });

  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [decoderFormat, setDecoderFormat] = useState("ble_runner_65");
  const [batchInterval, setBatchInterval] = useState(1000);

  const [status, setStatus] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [deviceLabel, setDeviceLabel] = useState("Unknown");
  const [notifyEnabled, setNotifyEnabled] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [lastFinishedSessionId, setLastFinishedSessionId] = useState(null);

  const [packetCount, setPacketCount] = useState(0);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [bufferedCount, setBufferedCount] = useState(0);
  const [lastSample, setLastSample] = useState(null);
  const [chartSamples, setChartSamples] = useState([]);
  const [latestBattery, setLatestBattery] = useState(null);
  const [latestDeviceTimestampMs, setLatestDeviceTimestampMs] = useState(null);
  const [latestDeviceTime, setLatestDeviceTime] = useState(null);
  const [latestUserName, setLatestUserName] = useState(null);
  const [latestWeight, setLatestWeight] = useState(null);
  const [latestMachineId, setLatestMachineId] = useState(null);
  const [packetsPerSecond, setPacketsPerSecond] = useState(0);
  const [viewMode, setViewMode] = useState("workout");
  const [historySessions, setHistorySessions] = useState([]);
  const [historySessionId, setHistorySessionId] = useState("");
  const [historyAdminUserId, setHistoryAdminUserId] = useState(null);
  const [historySearchQuery, setHistorySearchQuery] = useState("");
  const [historySearchFocused, setHistorySearchFocused] = useState(false);
  const [historySortBy, setHistorySortBy] = useState("date_time");
  const [historySortDir, setHistorySortDir] = useState("desc");
  const [historyPage, setHistoryPage] = useState(1);
  const [historySamples, setHistorySamples] = useState([]);
  const [historySessionMeta, setHistorySessionMeta] = useState(null);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyPredictions, setHistoryPredictions] = useState([]);
  const [historyPredMeta, setHistoryPredMeta] = useState(null);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminOverview, setAdminOverview] = useState(null);
  const [adminQuery, setAdminQuery] = useState("");
  const [adminSelectedUserId, setAdminSelectedUserId] = useState("");
  const [adminLiveByUser, setAdminLiveByUser] = useState({});
  const [adminUserForm, setAdminUserForm] = useState({
    username: "",
    email: "",
    password: "",
    is_admin: false,
    full_name: "",
    age: "",
    sex: "",
    height_cm: "",
    weight_kg: "",
    activity_level: "",
    experience_level: "",
    goal: "",
    injuries: "",
  });
  const [adminUserSessions, setAdminUserSessions] = useState([]);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const deviceRef = useRef(null);
  const notifyCharacteristicRef = useRef(null);
  const sampleBufferRef = useRef([]);
  const flushTimerRef = useRef(null);
  const sessionIdRef = useRef(null);
  const decoderFormatRef = useRef(decoderFormat);
  const authFieldsRef = useRef(null);
  const profileMenuRef = useRef(null);
  const toastIdRef = useRef(0);
  const toastTimersRef = useRef(new Map());
  const adminLivePrevRef = useRef({});
  const authRecoveryRef = useRef(false);
  const ppsCounterRef = useRef(0);
  const ppsTimerRef = useRef(null);
  const getApiBase = () => {
    const envBase = import.meta.env.VITE_API_BASE?.trim();
    if (envBase) {
      return envBase.replace(/\/+$/, "");
    }
    return `${window.location.origin}/api`;
  };
  const getAuthHeaders = () => (authToken ? { "X-Auth-Token": authToken } : {});

  useEffect(() => {
    if (!notifyEnabled) {
      setPacketsPerSecond(0);
      ppsCounterRef.current = 0;
      if (ppsTimerRef.current) {
        clearInterval(ppsTimerRef.current);
        ppsTimerRef.current = null;
      }
      return;
    }

    if (ppsTimerRef.current) {
      clearInterval(ppsTimerRef.current);
      ppsTimerRef.current = null;
    }

    ppsCounterRef.current = 0;
    ppsTimerRef.current = setInterval(() => {
      const count = ppsCounterRef.current;
      ppsCounterRef.current = 0;
      setPacketsPerSecond(count);
    }, 1000);

    return () => {
      if (ppsTimerRef.current) {
        clearInterval(ppsTimerRef.current);
        ppsTimerRef.current = null;
      }
    };
  }, [notifyEnabled]);

  const selectedExerciseName = useMemo(() => {
    return selectedExercise ? selectedExercise.name : "-";
  }, [selectedExercise]);

  const currentBmi = useMemo(() => {
    const h = Number(profileForm.height_cm || 0);
    const w = Number(profileForm.weight_kg || 0);
    if (!h || !w) {
      return null;
    }
    const m = h / 100;
    return Number((w / (m * m)).toFixed(2));
  }, [profileForm.height_cm, profileForm.weight_kg]);

  const selectedEquipmentName = useMemo(() => {
    if (!selectedEquipment) {
      return "-";
    }
    const option = EQUIPMENT_OPTIONS.find((item) => item.id === selectedEquipment);
    return option ? option.name : selectedEquipment;
  }, [selectedEquipment]);

  const visibleExercises = useMemo(() => {
    if (!selectedEquipment) {
      return [];
    }
    return EXERCISES.filter((exercise) => exercise.equipment === selectedEquipment);
  }, [selectedEquipment]);

  const isAdmin = useMemo(() => !!currentUser?.is_admin, [currentUser]);

  const downloadRandomIotJson = () => {
    const count = Math.max(historySamples.length || 0, 1);
    const today = new Date();
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const payload = Array.from({ length: count }, () => randomIoTRecord(dateStr));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const sessionTag = historySessionMeta?.session_id ? `session-${historySessionMeta.session_id}` : "session";
    link.href = url;
    link.download = `iot-data-${sessionTag}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const adminSelectedUser = useMemo(
    () => adminUsers.find((user) => String(user.id) === String(adminSelectedUserId)) || null,
    [adminSelectedUserId, adminUsers]
  );

  const exerciseImageByKey = useMemo(() => {
    const map = {};
    for (const exercise of EXERCISES) {
      const base = `${exercise.id}`.toLowerCase();
      const withEquipment = `${exercise.equipment}_${exercise.id}`.toLowerCase();
      map[base] = exercise.image;
      map[withEquipment] = exercise.image;
    }
    return map;
  }, []);

  const chartMeta = useMemo(() => {
    if (chartSamples.length < 2) {
      return null;
    }
    const allValues = [];
    for (const sample of chartSamples) {
      for (const series of CHART_SERIES) {
        const value = Number(sample[series.key]);
        if (Number.isFinite(value)) {
          allValues.push(value);
        }
      }
    }
    if (allValues.length < 2) {
      return null;
    }
    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    const width = 920;
    const height = 220;
    return {
      width,
      height,
      minVal,
      maxVal,
      lines: CHART_SERIES.map((series) => ({
        ...series,
        points: makePolylinePoints(
          chartSamples.map((sample) => Number(sample[series.key]) || 0),
          minVal,
          maxVal,
          width,
          height
        ),
      })),
    };
  }, [chartSamples]);

  const historyCombinedMeta = useMemo(() => {
    if (historySamples.length < 2) {
      return null;
    }
    const allValues = [];
    for (const sample of historySamples) {
      for (const series of HISTORY_SIGNAL_SERIES) {
        const value = Number(sample[series.key]);
        if (Number.isFinite(value)) {
          allValues.push(value);
        }
      }
    }
    if (allValues.length < 2) {
      return null;
    }
    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    const width = 920;
    const height = 260;
    return {
      width,
      height,
      lines: HISTORY_SIGNAL_SERIES.map((series) => ({
        ...series,
        points: makePolylinePoints(
          historySamples.map((sample) => Number(sample[series.key]) || 0),
          minVal,
          maxVal,
          width,
          height
        ),
      })),
    };
  }, [historySamples]);

  const historyExpectedModelClass = useMemo(() => {
    const exerciseName = String(historySessionMeta?.exercise_name || "").toLowerCase();
    if (!exerciseName) {
      return null;
    }
    if (exerciseName.includes("cross_body_hammer_curl") || exerciseName.includes("cross_curl")) {
      return "cross_curl";
    }
    if (exerciseName.includes("bicep_curl")) {
      return "bicep_curl";
    }
    if (exerciseName.includes("shoulder_press") || exerciseName.includes("arnold_press")) {
      return "arnold_press";
    }
    if (exerciseName.includes("goblet_squat")) {
      return "goblet_squat";
    }
    return null;
  }, [historySessionMeta?.exercise_name]);

  const historyModelAccuracy = useMemo(() => {
    if (!historyExpectedModelClass) {
      return null;
    }
    const labels = historyPredictions
      .map((pred) => String(pred?.predicted_label || "").toLowerCase())
      .filter((label) => !!label);
    if (labels.length === 0) {
      return null;
    }
    const correct = labels.filter((label) => label === historyExpectedModelClass).length;
    const pct = (correct / labels.length) * 100;
    return Number(pct.toFixed(2));
  }, [historyExpectedModelClass, historyPredictions]);

  const historyCompletedCount = useMemo(
    () => historySessions.filter((session) => !!session.is_completed).length,
    [historySessions]
  );

  const filteredHistorySessions = useMemo(() => {
    const query = historySearchQuery.trim().toLowerCase();
    if (!query) {
      return historySessions;
    }
    return historySessions.filter((session) => {
      const sessionNo = String(session.session_id || "");
      const exerciseRaw = String(session.exercise_name || "").toLowerCase();
      const exerciseLabel = formatExerciseLabel(session.exercise_name).toLowerCase();
      return sessionNo.includes(query) || exerciseRaw.includes(query) || exerciseLabel.includes(query);
    });
  }, [historySessions, historySearchQuery]);

  const sortedHistorySessions = useMemo(() => {
    const list = [...filteredHistorySessions];
    list.sort((a, b) => {
      let left = 0;
      let right = 0;
      if (historySortBy === "session_number") {
        left = Number(a.session_id || 0);
        right = Number(b.session_id || 0);
      } else if (historySortBy === "exercise_type") {
        left = formatExerciseLabel(a.exercise_name).toLowerCase();
        right = formatExerciseLabel(b.exercise_name).toLowerCase();
      } else {
        left = a.start_time ? new Date(a.start_time).getTime() : 0;
        right = b.start_time ? new Date(b.start_time).getTime() : 0;
      }
      if (left < right) {
        return historySortDir === "asc" ? -1 : 1;
      }
      if (left > right) {
        return historySortDir === "asc" ? 1 : -1;
      }
      return 0;
    });
    return list;
  }, [filteredHistorySessions, historySortBy, historySortDir]);

  const historyTotalPages = useMemo(() => {
    return Math.max(1, Math.ceil(sortedHistorySessions.length / HISTORY_SESSIONS_PER_PAGE));
  }, [sortedHistorySessions.length]);

  const pagedHistorySessions = useMemo(() => {
    const start = (historyPage - 1) * HISTORY_SESSIONS_PER_PAGE;
    return sortedHistorySessions.slice(start, start + HISTORY_SESSIONS_PER_PAGE);
  }, [historyPage, sortedHistorySessions]);

  const historySuggestions = useMemo(
    () => sortedHistorySessions.slice(0, 8),
    [sortedHistorySessions]
  );

  const selectHistorySession = (id) => {
    if (!id) {
      return;
    }
    setHistorySessionId(id);
    loadSessionHistory(id);
    setHistorySearchFocused(false);
  };

  const getSessionExerciseImage = (exerciseName) => {
    const normalized = String(exerciseName || "").toLowerCase();
    if (!normalized) {
      return null;
    }
    if (exerciseImageByKey[normalized]) {
      return exerciseImageByKey[normalized];
    }
    const parts = normalized.split("_");
    if (parts.length > 1) {
      const withoutEquipment = parts.slice(1).join("_");
      if (exerciseImageByKey[withoutEquipment]) {
        return exerciseImageByKey[withoutEquipment];
      }
    }
    return null;
  };

  const pushToast = (msg, type = "info") => {
    const id = toastIdRef.current + 1;
    toastIdRef.current = id;
    setToasts((prev) => [...prev, { id, msg, type }].slice(-4));
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      toastTimersRef.current.delete(id);
    }, 3200);
    toastTimersRef.current.set(id, timer);
  };

  const pushStatus = (msg, type = "info") => {
    setStatus(`[${new Date().toLocaleTimeString()}] ${msg}`);
    if ((viewMode === "workout" && selectedExercise) || viewMode === "history" || viewMode === "admin") {
      pushToast(msg, type);
    }
  };

  const handleAuthFieldsKeyDown = (event) => {
    if (event.key !== "Enter") {
      return;
    }
    const target = event.target;
    if (!target || (target.tagName !== "INPUT" && target.tagName !== "SELECT")) {
      return;
    }
    const root = authFieldsRef.current;
    if (!root) {
      return;
    }
    const fields = Array.from(root.querySelectorAll("input, select")).filter(
      (el) => !el.disabled && el.offsetParent !== null
    );
    const idx = fields.indexOf(target);
    if (idx < 0) {
      return;
    }
    event.preventDefault();
    if (idx < fields.length - 1) {
      fields[idx + 1].focus();
      return;
    }
    submitAuth();
  };

  const openBioEditor = () => {
    setProfileMenuOpen(false);
    if (viewMode !== "workout") {
      setViewMode("workout");
    }
    setTimeout(() => {
      const panel = document.getElementById("user-profile-panel");
      if (panel) {
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        pushStatus("Select an exercise to open profile editor.", "error");
      }
    }, 80);
  };

  const renderTopControls = ({ showBackToWorkout = false } = {}) => (
    <div className="top-logo-meta">
      {showBackToWorkout && (
        <button className="btn btn-sub" onClick={() => setViewMode("workout")}>
          Back to Workout
        </button>
      )}
      {viewMode !== "history" && (
        <button className="btn btn-sub" onClick={() => { setHistoryAdminUserId(null); setViewMode("history"); }}>
          My Data
        </button>
      )}
      {isAdmin && viewMode !== "admin" && (
        <button className="btn btn-sub" onClick={() => setViewMode("admin")}>
          Admin
        </button>
      )}
      <div className="profile-menu-wrap" ref={profileMenuRef}>
        <button
          className="avatar-btn"
          onClick={() => setProfileMenuOpen((prev) => !prev)}
          aria-label="Open user menu"
        >
          <span className="avatar-fallback">
            {(currentUser?.username?.[0] || "U").toUpperCase()}
          </span>
        </button>
        {profileMenuOpen && (
          <div className="profile-dropdown">
            <div className="profile-name">{currentUser?.username || "User"}</div>
            <div className="profile-bio-mini">
              <div className="profile-bio-row"><small>Name</small><span>{currentUser?.full_name || "-"}</span></div>
              <div className="profile-bio-row"><small>Age</small><span>{currentUser?.age ?? "-"}</span></div>
              <div className="profile-bio-row"><small>Sex</small><span>{currentUser?.sex || "-"}</span></div>
              <div className="profile-bio-row"><small>Height</small><span>{currentUser?.height_cm ? `${currentUser.height_cm} cm` : "-"}</span></div>
              <div className="profile-bio-row"><small>Weight</small><span>{currentUser?.weight_kg ? `${currentUser.weight_kg} kg` : "-"}</span></div>
              <div className="profile-bio-row"><small>BMI</small><span>{currentUser?.bmi ?? "-"}</span></div>
              <div className="profile-bio-row"><small>Goal</small><span>{currentUser?.goal || "-"}</span></div>
              <div className="profile-bio-row"><small>Activity</small><span>{currentUser?.activity_level || "-"}</span></div>
              <div className="profile-bio-row"><small>Experience</small><span>{currentUser?.experience_level || "-"}</span></div>
            </div>
            <button className="btn btn-sub" onClick={openBioEditor}>
              Edit Bio Data
            </button>
            <button className="btn btn-sub" onClick={logout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const apiFetch = async (path, options = {}) => {
    const base = getApiBase();
    const headers = {
      ...(options.headers || {}),
      ...getAuthHeaders(),
    };
    const res = await fetch(`${base}${path}`, { ...options, headers });

    const isAuthEndpoint = path.startsWith("/auth/login") || path.startsWith("/auth/register");
    if (res.status === 401 && authToken && !isAuthEndpoint && !authRecoveryRef.current) {
      authRecoveryRef.current = true;
      localStorage.removeItem("auth_token");
      setAuthToken("");
      setCurrentUser(null);
      setSelectedEquipment(null);
      setSelectedExercise(null);
      setViewMode("workout");
      setHistorySessions([]);
      setHistorySessionId("");
      setHistoryAdminUserId(null);
      setHistorySamples([]);
      setHistorySessionMeta(null);
      setHistoryPredictions([]);
      setHistoryPredMeta(null);
      setSessionId(null);
      setLastFinishedSessionId(null);
      setStatus("[Session expired] Please login again.");
      setTimeout(() => {
        authRecoveryRef.current = false;
      }, 600);
    }

    return res;
  };

  const onCharacteristicValueChanged = (event) => {
    const value = event.target.value;
    const samples = decodePacket(value, decoderFormatRef.current);

    setPacketCount((n) => n + 1);
    ppsCounterRef.current += 1;
    if (samples.length > 0) {
      sampleBufferRef.current.push(...samples);
      setBufferedCount(sampleBufferRef.current.length);
      setChartSamples((prev) => [...prev, ...samples].slice(-260));
      const latest = samples[samples.length - 1];
      setLastSample(latest);
      if (latest.battery !== undefined) {
        setLatestBattery(latest.battery);
      }
      if (latest.device_timestamp_ms !== undefined) {
        setLatestDeviceTimestampMs(latest.device_timestamp_ms);
      }
      if (latest.device_time !== undefined) {
        setLatestDeviceTime(latest.device_time);
      }
      if (latest.weight !== undefined) {
        setLatestWeight(latest.weight);
      }
      if (latest.machine_id !== undefined) {
        setLatestMachineId(latest.machine_id);
      }
      if (latest.user_name !== undefined) {
        setLatestUserName(latest.user_name);
      }
    }
  };

  const clearFlushTimer = () => {
    if (flushTimerRef.current) {
      clearInterval(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  };

  const flushSamples = async () => {
    const currentSessionId = sessionIdRef.current;
    if (!currentSessionId || sampleBufferRef.current.length === 0) {
      return;
    }

    const chunk = sampleBufferRef.current.splice(0, 500);
    const uploadSamples = chunk.map((sample) => ({
      ts_micro: sample.ts_micro,
      ax: sample.ax,
      ay: sample.ay,
      az: sample.az,
      gx: sample.gx,
      gy: sample.gy,
      gz: sample.gz,
    }));

    const res = await apiFetch(`/sessions/${currentSessionId}/imu/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ samples: uploadSamples }),
    });

    if (!res.ok) {
      sampleBufferRef.current.unshift(...chunk);
      setBufferedCount(sampleBufferRef.current.length);
      throw new Error(`Upload failed: HTTP ${res.status}`);
    }

    setUploadedCount((n) => n + chunk.length);
    setBufferedCount(sampleBufferRef.current.length);
  };

  const disconnectBle = async () => {
    clearFlushTimer();

    if (notifyCharacteristicRef.current) {
      try {
        notifyCharacteristicRef.current.removeEventListener("characteristicvaluechanged", onCharacteristicValueChanged);
        await notifyCharacteristicRef.current.stopNotifications();
      } catch (_err) {
      }
      notifyCharacteristicRef.current = null;
    }

    if (deviceRef.current?.gatt?.connected) {
      deviceRef.current.gatt.disconnect();
    }

    setIsConnected(false);
    setNotifyEnabled(false);
    setDeviceLabel("Unknown");
    setLatestUserName(null);
    setLatestWeight(null);
    setLatestMachineId(null);
    setPacketsPerSecond(0);
    ppsCounterRef.current = 0;
    if (ppsTimerRef.current) {
      clearInterval(ppsTimerRef.current);
      ppsTimerRef.current = null;
    }
    pushStatus("BLE disconnected.", "info");
  };

  const connectBle = async () => {
    if (!navigator.bluetooth) {
      throw new Error("Web Bluetooth is not available in this browser.");
    }

    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [SERVICE_UUID],
    });

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);
    const characteristic = await service.getCharacteristic(NOTIFY_CHARACTERISTIC_UUID);

    deviceRef.current = device;
    notifyCharacteristicRef.current = characteristic;

    device.addEventListener("gattserverdisconnected", () => {
      clearFlushTimer();
      setIsConnected(false);
      setNotifyEnabled(false);
      pushStatus("Device disconnected from BLE.", "error");
    });

    characteristic.addEventListener("characteristicvaluechanged", onCharacteristicValueChanged);
    await characteristic.startNotifications();

    setDeviceLabel(device.name || "Unknown");
    setIsConnected(true);
    setNotifyEnabled(true);
    pushStatus(`Connected: ${device.name || "Unknown"} | Notify ON (${NOTIFY_CHARACTERISTIC_UUID})`, "success");
  };

  const startSession = async () => {
    if (!isConnected || !notifyEnabled) {
      throw new Error("Connect BLE first. Notify must be ON.");
    }

    const payload = {
      exercise_name: `${selectedEquipmentName}_${selectedExerciseName}`
        .toLowerCase()
        .replace(/[\s,&-]+/g, "_")
        .replace(/^_|_$/g, ""),
      start_time: new Date().toISOString(),
    };

    const res = await apiFetch("/sessions/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`Start session failed: HTTP ${res.status}`);
    }

    const data = await res.json();
    sampleBufferRef.current = [];
    setBufferedCount(0);
    setUploadedCount(0);
    setPacketCount(0);
    setLastSample(null);
    setLatestBattery(null);
    setLatestDeviceTimestampMs(null);
    setLatestDeviceTime(null);
    setLatestUserName(null);
    setLatestWeight(null);
    setLatestMachineId(null);
    setPacketsPerSecond(0);
    ppsCounterRef.current = 0;
    if (ppsTimerRef.current) {
      clearInterval(ppsTimerRef.current);
      ppsTimerRef.current = null;
    }
    setChartSamples([]);
    setLastFinishedSessionId(null);
    setSessionId(data.session_id);
    sessionIdRef.current = data.session_id;

    clearFlushTimer();
    const intervalMs = Math.max(200, Number(batchInterval || 1000));
    flushTimerRef.current = setInterval(() => {
      flushSamples().catch((err) => pushStatus(err.message));
    }, intervalMs);

    pushStatus(`Session ${data.session_id} started.`, "success");
  };

  const stopSession = async () => {
    const currentSessionId = sessionIdRef.current;
    if (!currentSessionId) {
      return;
    }

    clearFlushTimer();
    await flushSamples();

    const res = await apiFetch(`/sessions/${currentSessionId}/complete`, { method: "POST" });

    if (!res.ok) {
      throw new Error(`Complete session failed: HTTP ${res.status}`);
    }

    pushStatus(`Session ${currentSessionId} completed.`, "info");
    setSessionId(null);
    sessionIdRef.current = null;
    setLastFinishedSessionId(currentSessionId);
  };

  const deleteSession = async () => {
    const targetSessionId = lastFinishedSessionId;
    if (!targetSessionId) {
      throw new Error("No finished session available to delete.");
    }

    clearFlushTimer();
    const res = await apiFetch(`/sessions/${targetSessionId}`, { method: "DELETE" });
    if (!res.ok) {
      throw new Error(`Delete session failed: HTTP ${res.status}`);
    }

    sampleBufferRef.current = [];
    setBufferedCount(0);
    setUploadedCount(0);
    setPacketCount(0);
    setLastSample(null);
    setChartSamples([]);
    setLastFinishedSessionId(null);
    pushStatus(`Session ${targetSessionId} deleted.`, "info");
  };

  const loadMySessions = async (adminUserIdOverride = undefined) => {
    setHistoryBusy(true);
    try {
      const effectiveAdminUserId = adminUserIdOverride === undefined ? historyAdminUserId : adminUserIdOverride;
      const res = effectiveAdminUserId
        ? await apiFetch(`/admin/users/${effectiveAdminUserId}/sessions?limit=300`)
        : await apiFetch("/sessions/mine?limit=300");
      if (!res.ok) {
        throw new Error(`Failed to load sessions: HTTP ${res.status}`);
      }
      const data = await res.json();
      const sessions = Array.isArray(data.sessions) ? data.sessions : [];
      setHistorySessions(sessions);

      if (sessions.length === 0) {
        setHistorySessionId("");
        setHistorySamples([]);
        setHistorySessionMeta(null);
        setHistoryPredictions([]);
        setHistoryPredMeta(null);
        pushStatus("No sessions found for this user.");
        return;
      }

      const selectedId = historySessionId || String(sessions[0].session_id);
      setHistorySessionId(selectedId);
      await loadSessionHistory(selectedId);
    } catch (err) {
      pushStatus(err.message);
    } finally {
      setHistoryBusy(false);
    }
  };

  const loadSessionHistory = async (targetSessionId, adminUserIdOverride = null) => {
    if (!targetSessionId) {
      return;
    }
    setHistoryBusy(true);
    try {
      const effectiveAdminUserId = adminUserIdOverride ?? historyAdminUserId;
      const res = effectiveAdminUserId
        ? await apiFetch(`/admin/sessions/${targetSessionId}/imu?limit=200000`)
        : await apiFetch(`/sessions/${targetSessionId}/imu?limit=200000`);
      if (!res.ok) {
        throw new Error(`Failed to load session IMU: HTTP ${res.status}`);
      }
      const data = await res.json();
      setHistorySamples(Array.isArray(data.samples) ? data.samples : []);
      setHistorySessionMeta({
        session_id: data.session_id,
        exercise_name: data.exercise_name,
        start_time: data.start_time,
        is_completed: data.is_completed,
        total_samples: data.total_samples,
      });
      try {
        await loadSessionPredictions(targetSessionId, effectiveAdminUserId);
      } catch (predErr) {
        setHistoryPredictions([]);
        setHistoryPredMeta({
          model_loaded: false,
          model_name: null,
          class_names: [],
          total_windows: 0,
          window: 0,
          stride: 0,
          sample_rate_hz: 0,
          error: predErr.message || "Prediction failed",
        });
      }
      pushStatus(`Loaded historical session ${data.session_id}.`, "success");
    } catch (err) {
      pushStatus(err.message);
    } finally {
      setHistoryBusy(false);
    }
  };

  const loadSessionPredictions = async (targetSessionId, adminUserIdOverride = null) => {
    if (!targetSessionId) {
      return;
    }
    const effectiveAdminUserId = adminUserIdOverride ?? historyAdminUserId;
    const res = effectiveAdminUserId
      ? await apiFetch(`/admin/sessions/${targetSessionId}/dst-predictions?max_windows=5000`)
      : await apiFetch(`/sessions/${targetSessionId}/dst-predictions?max_windows=5000`);
    if (!res.ok) {
      throw new Error(`Failed to run DST model: HTTP ${res.status}`);
    }
    const data = await res.json();
    setHistoryPredictions(Array.isArray(data.predictions) ? data.predictions : []);
    setHistoryPredMeta({
      model_loaded: !!data.model_loaded,
      model_name: data.model_name || null,
      class_names: Array.isArray(data.class_names) ? data.class_names : [],
      total_windows: Number(data.total_windows || 0),
      window: Number(data.window || 0),
      stride: Number(data.stride || 0),
      sample_rate_hz: Number(data.sample_rate_hz || 0),
      error: data.error || null,
    });
  };

  const adminDeleteSession = async (targetSessionId) => {
    if (!targetSessionId) {
      throw new Error("Session id is required.");
    }
    const res = await apiFetch(`/admin/sessions/${targetSessionId}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || `Delete session failed: HTTP ${res.status}`);
    }
    setAdminUserSessions((prev) => prev.filter((s) => s.session_id !== targetSessionId));
    setHistorySessions((prev) => prev.filter((s) => s.session_id !== targetSessionId));
    if (String(historySessionId) === String(targetSessionId)) {
      setHistorySessionId("");
      setHistorySessionMeta(null);
      setHistorySamples([]);
      setHistoryPredictions([]);
      setHistoryPredMeta(null);
    }
    pushStatus(`Deleted session ${targetSessionId}.`, "success");
  };

  const adminViewSessionInHistory = async (userId, targetSessionId) => {
    if (!userId || !targetSessionId) {
      return;
    }
    setHistoryAdminUserId(Number(userId));
    setViewMode("history");
    const userSessions = await apiFetch(`/admin/users/${userId}/sessions?limit=300`);
    if (!userSessions.ok) {
      throw new Error(`Failed to load user sessions: HTTP ${userSessions.status}`);
    }
    const data = await userSessions.json();
    setHistorySessions(Array.isArray(data.sessions) ? data.sessions : []);
    setHistorySessionId(String(targetSessionId));
    await loadSessionHistory(String(targetSessionId), Number(userId));
  };

  const loadAdminOverview = async () => {
    const res = await apiFetch("/admin/overview");
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || `Failed to load admin overview: HTTP ${res.status}`);
    }
    const data = await res.json();
    setAdminOverview(data);
  };

  const loadAdminUsers = async () => {
    const query = adminQuery.trim();
    const suffix = query ? `?q=${encodeURIComponent(query)}&limit=500` : "?limit=500";
    const res = await apiFetch(`/admin/users${suffix}`);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || `Failed to load users: HTTP ${res.status}`);
    }
    const data = await res.json();
    const users = Array.isArray(data.users) ? data.users : [];
    setAdminUsers(users);
    if (users.length === 0) {
      setAdminSelectedUserId("");
      setAdminUserSessions([]);
      return;
    }
    const preferred = users.find((u) => String(u.id) === String(adminSelectedUserId)) || users[0];
    setAdminSelectedUserId(String(preferred.id));
    setAdminUserForm({
      username: preferred.username || "",
      email: preferred.email || "",
      password: "",
      is_admin: !!preferred.is_admin,
      full_name: preferred.full_name || "",
      age: preferred.age ?? "",
      sex: preferred.sex || "",
      height_cm: preferred.height_cm ?? "",
      weight_kg: preferred.weight_kg ?? "",
      activity_level: preferred.activity_level || "",
      experience_level: preferred.experience_level || "",
      goal: preferred.goal || "",
      injuries: preferred.injuries || "",
    });
    await loadAdminUserSessions(preferred.id);
  };

  const loadAdminUserSessions = async (userId) => {
    if (!userId) {
      setAdminUserSessions([]);
      return;
    }
    const res = await apiFetch(`/admin/users/${userId}/sessions?limit=300`);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || `Failed to load user sessions: HTTP ${res.status}`);
    }
    const data = await res.json();
    setAdminUserSessions(Array.isArray(data.sessions) ? data.sessions : []);
  };

  const loadAdminLiveStatus = async () => {
    const res = await apiFetch("/admin/live-status");
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || `Failed to load live status: HTTP ${res.status}`);
    }
    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items : [];
    const prev = adminLivePrevRef.current || {};
    const currentRaw = {};
    const nextView = {};

    for (const item of items) {
      const userId = Number(item.user_id);
      const activeSessionId = item.active_session_id ?? null;
      const lastImuId = item.active_last_imu_id ?? null;
      const prevItem = prev[userId];
      const recordingNow =
        !!activeSessionId &&
        !!lastImuId &&
        !!prevItem &&
        prevItem.active_session_id === activeSessionId &&
        Number(lastImuId) > Number(prevItem.active_last_imu_id || 0);

      currentRaw[userId] = {
        active_session_id: activeSessionId,
        active_last_imu_id: lastImuId,
      };
      nextView[userId] = {
        ...item,
        recording_now: recordingNow || (!!activeSessionId && !prevItem && Number(item.active_sample_count || 0) > 0),
      };
    }

    adminLivePrevRef.current = currentRaw;
    setAdminLiveByUser(nextView);
  };

  const selectAdminUser = async (userId) => {
    const target = adminUsers.find((u) => String(u.id) === String(userId));
    setAdminSelectedUserId(String(userId));
    if (!target) {
      return;
    }
    setAdminUserForm({
      username: target.username || "",
      email: target.email || "",
      password: "",
      is_admin: !!target.is_admin,
      full_name: target.full_name || "",
      age: target.age ?? "",
      sex: target.sex || "",
      height_cm: target.height_cm ?? "",
      weight_kg: target.weight_kg ?? "",
      activity_level: target.activity_level || "",
      experience_level: target.experience_level || "",
      goal: target.goal || "",
      injuries: target.injuries || "",
    });
    await loadAdminUserSessions(userId);
  };

  const saveAdminUser = async () => {
    if (!adminSelectedUserId) {
      throw new Error("Select a user first.");
    }
    const payload = {
      username: adminUserForm.username.trim(),
      email: adminUserForm.email.trim(),
      password: adminUserForm.password.trim() || undefined,
      is_admin: !!adminUserForm.is_admin,
      full_name: adminUserForm.full_name.trim() || null,
      age: adminUserForm.age ? Number(adminUserForm.age) : null,
      sex: adminUserForm.sex || null,
      height_cm: adminUserForm.height_cm ? Number(adminUserForm.height_cm) : null,
      weight_kg: adminUserForm.weight_kg ? Number(adminUserForm.weight_kg) : null,
      activity_level: adminUserForm.activity_level || null,
      experience_level: adminUserForm.experience_level || null,
      goal: adminUserForm.goal || null,
      injuries: adminUserForm.injuries || null,
    };
    const res = await apiFetch(`/admin/users/${adminSelectedUserId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || `Failed to update user: HTTP ${res.status}`);
    }
    const updatedUser = await res.json();
    setAdminUserForm((prev) => ({ ...prev, password: "" }));
    setAdminUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? { ...u, ...updatedUser } : u)));
    if (updatedUser.id === currentUser?.id) {
      setCurrentUser(updatedUser);
    }
    pushStatus(`Updated user ${updatedUser.username}.`, "success");
    await loadAdminUserSessions(updatedUser.id);
  };

  const adminDeleteUser = async () => {
    if (!adminSelectedUserId) {
      throw new Error("Select a user first.");
    }
    const userId = Number(adminSelectedUserId);
    const res = await apiFetch(`/admin/users/${userId}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || `Failed to delete user: HTTP ${res.status}`);
    }
    const data = await res.json();
    setAdminUsers((prev) => prev.filter((u) => u.id !== userId));
    setAdminUserSessions([]);
    setAdminSelectedUserId("");
    setAdminUserForm({
      username: "",
      email: "",
      password: "",
      is_admin: false,
      full_name: "",
      age: "",
      sex: "",
      height_cm: "",
      weight_kg: "",
      activity_level: "",
      experience_level: "",
      goal: "",
      injuries: "",
    });
    pushStatus(
      `Deleted user ${userId} (sessions: ${data.deleted_sessions}, imu: ${data.deleted_imu_rows}).`,
      "success"
    );
  };

  useEffect(() => {
    decoderFormatRef.current = decoderFormat;
  }, [decoderFormat]);

  useEffect(() => {
    if (!authToken) {
      setCurrentUser(null);
      setStatus("");
      return;
    }
    let cancelled = false;
    apiFetch("/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          localStorage.removeItem("auth_token");
          if (!cancelled) {
            setAuthToken("");
            setCurrentUser(null);
          }
          return;
        }
        const me = await res.json();
        if (!cancelled) {
          setCurrentUser(me);
        }
      })
      .catch(() => {
        localStorage.removeItem("auth_token");
        if (!cancelled) {
          setAuthToken("");
          setCurrentUser(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    if (!currentUser || viewMode !== "history") {
      return;
    }
    loadMySessions().catch(() => {});
  }, [currentUser, viewMode]);

  useEffect(() => {
    if (!currentUser || !isAdmin || viewMode !== "admin") {
      return;
    }
    setAdminBusy(true);
    Promise.all([loadAdminOverview(), loadAdminUsers(), loadAdminLiveStatus()])
      .catch((err) => pushStatus(err.message, "error"))
      .finally(() => setAdminBusy(false));
  }, [currentUser, isAdmin, viewMode]);

  useEffect(() => {
    if (!currentUser || !isAdmin || viewMode !== "admin") {
      return;
    }
    const timer = setInterval(() => {
      loadAdminLiveStatus().catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [currentUser, isAdmin, viewMode]);

  useEffect(() => {
    setHistoryPage(1);
  }, [historySearchQuery, historySortBy, historySortDir]);

  useEffect(() => {
    if (historyPage > historyTotalPages) {
      setHistoryPage(historyTotalPages);
    }
  }, [historyPage, historyTotalPages]);

  useEffect(() => {
    const onPointerDown = (event) => {
      if (!profileMenuRef.current) {
        return;
      }
      if (!profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  useEffect(() => {
    return () => {
      clearFlushTimer();
      for (const timer of toastTimersRef.current.values()) {
        clearTimeout(timer);
      }
      toastTimersRef.current.clear();
    };
  }, []);

  const submitAuth = async () => {
    setAuthBusy(true);
    try {
      if (authMode === "register") {
        if (!authSex || !authActivityLevel || !authExperienceLevel || !authGoal) {
          throw new Error("Please select sex, activity level, experience level, and goal.");
        }
        const res = await apiFetch("/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: authUsername.trim(),
            email: authEmail.trim(),
            password: authPassword,
            full_name: authFullName.trim() || null,
            age: authAge ? Number(authAge) : null,
            sex: authSex.trim() || null,
            height_cm: authHeightCm ? Number(authHeightCm) : null,
            weight_kg: authWeightKg ? Number(authWeightKg) : null,
            activity_level: authActivityLevel.trim() || null,
            experience_level: authExperienceLevel.trim() || null,
            goal: authGoal.trim() || null,
            injuries: authInjuries.trim() || null,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || `Register failed: HTTP ${res.status}`);
        }
        const data = await res.json();
        localStorage.setItem("auth_token", data.token);
        setAuthToken(data.token);
        setCurrentUser(data.user);
        setAuthPassword("");
        return;
      }

      const res = await apiFetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username_or_email: authUsername.trim(),
          password: authPassword,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || `Login failed: HTTP ${res.status}`);
      }
      const data = await res.json();
      localStorage.setItem("auth_token", data.token);
      setAuthToken(data.token);
      setCurrentUser(data.user);
      setAuthPassword("");
    } catch (err) {
      pushStatus(err.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const logout = async () => {
    try {
      if (authToken) {
        await apiFetch("/auth/logout", { method: "POST" });
      }
    } catch (_err) {
    } finally {
      localStorage.removeItem("auth_token");
      setAuthToken("");
      setCurrentUser(null);
      setSelectedEquipment(null);
      setSelectedExercise(null);
      setViewMode("workout");
      setHistorySessions([]);
      setHistorySessionId("");
      setHistorySamples([]);
      setHistorySessionMeta(null);
      setHistoryPredictions([]);
      setHistoryPredMeta(null);
      setAdminUsers([]);
      setAdminOverview(null);
      setAdminQuery("");
      setAdminSelectedUserId("");
      setAdminUserSessions([]);
      setAdminLiveByUser({});
      adminLivePrevRef.current = {};
      setSessionId(null);
      setLastFinishedSessionId(null);
      setStatus("");
    }
  };

  const saveProfile = async () => {
    if (!currentUser) {
      return;
    }
    setProfileBusy(true);
    try {
      const payload = {
        full_name: profileForm.full_name || null,
        age: profileForm.age ? Number(profileForm.age) : null,
        sex: profileForm.sex || null,
        height_cm: profileForm.height_cm ? Number(profileForm.height_cm) : null,
        weight_kg: profileForm.weight_kg ? Number(profileForm.weight_kg) : null,
        activity_level: profileForm.activity_level || null,
        experience_level: profileForm.experience_level || null,
        goal: profileForm.goal || null,
        injuries: profileForm.injuries || null,
      };
      const res = await apiFetch("/users/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || `Profile update failed: HTTP ${res.status}`);
      }
      const user = await res.json();
      setCurrentUser(user);
      pushStatus("Profile updated.");
    } catch (err) {
      pushStatus(err.message);
    } finally {
      setProfileBusy(false);
    }
  };

  useEffect(() => {
    if (!currentUser) {
      return;
    }
    setProfileForm({
      full_name: currentUser.full_name || "",
      age: currentUser.age ?? "",
      sex: currentUser.sex || "",
      height_cm: currentUser.height_cm ?? "",
      weight_kg: currentUser.weight_kg ?? "",
      activity_level: currentUser.activity_level || "",
      experience_level: currentUser.experience_level || "",
      goal: currentUser.goal || "",
      injuries: currentUser.injuries || "",
    });
  }, [currentUser]);

  if (!currentUser) {
    return (
      <main className="app">
        <section className="top-logo-row">
          <img
            src={LOGO_PATH}
            alt="Logo"
            className="top-logo"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        </section>
        <section className="hero auth-hero">
          <h1>{authMode === "register" ? "Create Account" : "Login"}</h1>
          <p>
            {authMode === "register"
              ? "Register once, then all your sessions are saved under your account."
              : "Login to continue and record sessions under your account."}
          </p>
          <div className="fields" ref={authFieldsRef} onKeyDown={handleAuthFieldsKeyDown}>
            <div className="field">
              <label>{authMode === "register" ? "Username" : "Username or Email"}</label>
              <input
                value={authUsername}
                onChange={(e) => setAuthUsername(e.target.value)}
                placeholder={authMode === "register" ? "your_username" : "username or email"}
              />
            </div>
            {authMode === "register" && (
              <>
                <div className="field">
                  <label>Email</label>
                  <input
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div className="field">
                  <label>Full Name</label>
                  <input value={authFullName} onChange={(e) => setAuthFullName(e.target.value)} placeholder="Full name" />
                </div>
                <div className="field">
                  <label>Age</label>
                  <input type="number" value={authAge} onChange={(e) => setAuthAge(e.target.value)} placeholder="Age" />
                </div>
                <div className="field">
                  <label>Sex</label>
                  <select value={authSex} onChange={(e) => setAuthSex(e.target.value)}>
                    <option value="">Select sex</option>
                    {SEX_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Height (cm)</label>
                  <input type="number" value={authHeightCm} onChange={(e) => setAuthHeightCm(e.target.value)} placeholder="e.g. 175" />
                </div>
                <div className="field">
                  <label>Weight (kg)</label>
                  <input type="number" value={authWeightKg} onChange={(e) => setAuthWeightKg(e.target.value)} placeholder="e.g. 72" />
                </div>
                <div className="field">
                  <label>Activity Level</label>
                  <select value={authActivityLevel} onChange={(e) => setAuthActivityLevel(e.target.value)}>
                    <option value="">Select activity level</option>
                    {ACTIVITY_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Experience Level</label>
                  <select value={authExperienceLevel} onChange={(e) => setAuthExperienceLevel(e.target.value)}>
                    <option value="">Select experience level</option>
                    {EXPERIENCE_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Goal</label>
                  <select value={authGoal} onChange={(e) => setAuthGoal(e.target.value)}>
                    <option value="">Select goal</option>
                    {GOAL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Injuries/Limitations</label>
                  <input value={authInjuries} onChange={(e) => setAuthInjuries(e.target.value)} placeholder="Optional notes" />
                </div>
              </>
            )}
            <div className="field">
              <label>Password</label>
              <input
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="password"
              />
            </div>
          </div>
          <div className="row" style={{ marginTop: "12px" }}>
            <button className="btn btn-main" disabled={authBusy} onClick={submitAuth}>
              {authBusy ? "Please wait..." : authMode === "register" ? "Register" : "Login"}
            </button>
            <button
              className="btn btn-sub"
              disabled={authBusy}
              onClick={() => setAuthMode((prev) => (prev === "register" ? "login" : "register"))}
            >
              {authMode === "register" ? "Have account? Login" : "New user? Register"}
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (viewMode === "admin") {
    return (
      <main className="app">
        <section className="top-logo-row">
          <img
            src={LOGO_PATH}
            alt="Logo"
            className="top-logo"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          {renderTopControls({ showBackToWorkout: true })}
        </section>

        <section className="hero">
          <h1>Admin Panel</h1>
          <p>Manage users, reset passwords, adjust roles, and inspect user session data.</p>
          <div className="row">
            <button
              className="btn btn-main"
              disabled={adminBusy}
              onClick={async () => {
                try {
                  setAdminBusy(true);
                  await Promise.all([loadAdminOverview(), loadAdminUsers(), loadAdminLiveStatus()]);
                  pushStatus("Admin data refreshed.", "success");
                } catch (err) {
                  pushStatus(err.message, "error");
                } finally {
                  setAdminBusy(false);
                }
              }}
            >
              {adminBusy ? "Loading..." : "Refresh Admin Data"}
            </button>
          </div>
        </section>

        <section className="panel">
          <h3 className="section-title">Overview</h3>
          <div className="meta">
            <div>
              <small>Total Users</small>
              <strong>{adminOverview?.total_users ?? 0}</strong>
            </div>
            <div>
              <small>Total Sessions</small>
              <strong>{adminOverview?.total_sessions ?? 0}</strong>
            </div>
            <div>
              <small>Total IMU Samples</small>
              <strong>{adminOverview?.total_samples ?? 0}</strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <h3 className="section-title">Users</h3>
          <div className="admin-search-row">
            <input
              value={adminQuery}
              onChange={(e) => setAdminQuery(e.target.value)}
              placeholder="Search username or email"
            />
            <button
              className="btn btn-sub"
              onClick={async () => {
                try {
                  setAdminBusy(true);
                  await loadAdminUsers();
                } catch (err) {
                  pushStatus(err.message, "error");
                } finally {
                  setAdminBusy(false);
                }
              }}
              disabled={adminBusy}
            >
              Search
            </button>
          </div>
          <div className="admin-users-grid">
            {adminUsers.map((user) => (
              <button
                key={user.id}
                className={`admin-user-card ${String(user.id) === String(adminSelectedUserId) ? "active" : ""}`}
                onClick={() => {
                  selectAdminUser(user.id).catch((err) => pushStatus(err.message, "error"));
                }}
              >
                {adminLiveByUser[user.id]?.active_session_id ? (
                  <span className={`admin-live-pill ${adminLiveByUser[user.id]?.recording_now ? "on" : "off"}`}>
                    {adminLiveByUser[user.id]?.recording_now ? "Recording Data" : "Set Active (No new data)"}
                  </span>
                ) : (
                  <span className="admin-live-pill idle">No Active Set</span>
                )}
                <strong>{user.username}</strong>
                <span>{user.email}</span>
                <span>{user.is_admin ? "Admin" : "User"}</span>
                <span>Sessions: {user.session_count}</span>
                <span>Samples: {user.sample_count}</span>
                {adminLiveByUser[user.id]?.active_session_id && (
                  <span>
                    Active Session: #{adminLiveByUser[user.id].active_session_id} | {formatExerciseLabel(adminLiveByUser[user.id].active_exercise_name)}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>

        <section className="panel">
          <h3 className="section-title">Edit User</h3>
          {!adminSelectedUser ? (
            <div className="chart-empty">Select a user to edit details.</div>
          ) : (
            <>
              <div className="fields">
                <div className="field">
                  <label>Username</label>
                  <input value={adminUserForm.username} onChange={(e) => setAdminUserForm((p) => ({ ...p, username: e.target.value }))} />
                </div>
                <div className="field">
                  <label>Email</label>
                  <input value={adminUserForm.email} onChange={(e) => setAdminUserForm((p) => ({ ...p, email: e.target.value }))} />
                </div>
                <div className="field">
                  <label>Reset Password</label>
                  <input type="password" value={adminUserForm.password} onChange={(e) => setAdminUserForm((p) => ({ ...p, password: e.target.value }))} placeholder="Leave blank to keep current" />
                </div>
                <div className="field">
                  <label>Role</label>
                  <select
                    value={adminUserForm.is_admin ? "admin" : "user"}
                    onChange={(e) => setAdminUserForm((p) => ({ ...p, is_admin: e.target.value === "admin" }))}
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="field">
                  <label>Full Name</label>
                  <input value={adminUserForm.full_name} onChange={(e) => setAdminUserForm((p) => ({ ...p, full_name: e.target.value }))} />
                </div>
                <div className="field">
                  <label>Age</label>
                  <input type="number" value={adminUserForm.age} onChange={(e) => setAdminUserForm((p) => ({ ...p, age: e.target.value }))} />
                </div>
                <div className="field">
                  <label>Sex</label>
                  <select value={adminUserForm.sex} onChange={(e) => setAdminUserForm((p) => ({ ...p, sex: e.target.value }))}>
                    <option value="">Select sex</option>
                    {SEX_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Height (cm)</label>
                  <input type="number" value={adminUserForm.height_cm} onChange={(e) => setAdminUserForm((p) => ({ ...p, height_cm: e.target.value }))} />
                </div>
                <div className="field">
                  <label>Weight (kg)</label>
                  <input type="number" value={adminUserForm.weight_kg} onChange={(e) => setAdminUserForm((p) => ({ ...p, weight_kg: e.target.value }))} />
                </div>
                <div className="field">
                  <label>Activity Level</label>
                  <select value={adminUserForm.activity_level} onChange={(e) => setAdminUserForm((p) => ({ ...p, activity_level: e.target.value }))}>
                    <option value="">Select activity level</option>
                    {ACTIVITY_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Experience Level</label>
                  <select value={adminUserForm.experience_level} onChange={(e) => setAdminUserForm((p) => ({ ...p, experience_level: e.target.value }))}>
                    <option value="">Select experience level</option>
                    {EXPERIENCE_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Goal</label>
                  <select value={adminUserForm.goal} onChange={(e) => setAdminUserForm((p) => ({ ...p, goal: e.target.value }))}>
                    <option value="">Select goal</option>
                    {GOAL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Injuries/Limitations</label>
                  <input value={adminUserForm.injuries} onChange={(e) => setAdminUserForm((p) => ({ ...p, injuries: e.target.value }))} />
                </div>
              </div>
              <div className="row" style={{ marginTop: "12px" }}>
                <button
                  className="btn btn-main"
                  onClick={async () => {
                    try {
                      setAdminBusy(true);
                      await saveAdminUser();
                      await Promise.all([loadAdminOverview(), loadAdminUsers()]);
                    } catch (err) {
                      pushStatus(err.message, "error");
                    } finally {
                      setAdminBusy(false);
                    }
                  }}
                  disabled={adminBusy}
                >
                  {adminBusy ? "Saving..." : "Save User"}
                </button>
                <button
                  className="btn btn-red"
                  onClick={async () => {
                    try {
                      setAdminBusy(true);
                      await adminDeleteUser();
                      await Promise.all([loadAdminOverview(), loadAdminUsers(), loadAdminLiveStatus()]);
                    } catch (err) {
                      pushStatus(err.message, "error");
                    } finally {
                      setAdminBusy(false);
                    }
                  }}
                  disabled={adminBusy || !adminSelectedUserId}
                >
                  Delete User + Sessions
                </button>
              </div>
            </>
          )}
        </section>

        <section className="panel">
          <h3 className="section-title">Selected User Sessions</h3>
          <div className="admin-session-list">
            {adminUserSessions.length === 0 ? (
              <div className="chart-empty">No sessions found for selected user.</div>
            ) : (
              adminUserSessions.map((session) => (
                <div key={session.session_id} className="admin-session-item">
                  <strong>#{session.session_id} {formatExerciseLabel(session.exercise_name)}</strong>
                  <span>{session.is_completed ? "completed" : "open"} | {session.sample_count} samples</span>
                  <span>{session.start_time ? new Date(session.start_time).toLocaleString() : "-"}</span>
                  <div className="row">
                    <button
                      className="btn btn-sub"
                      onClick={async () => {
                        try {
                          await adminViewSessionInHistory(adminSelectedUserId, session.session_id);
                        } catch (err) {
                          pushStatus(err.message, "error");
                        }
                      }}
                    >
                      View
                    </button>
                    <button
                      className="btn btn-red"
                      onClick={async () => {
                        try {
                          await adminDeleteSession(session.session_id);
                          await loadAdminOverview();
                          await loadAdminUsers();
                        } catch (err) {
                          pushStatus(err.message, "error");
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <div className="toast-stack toast-center">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast toast-${toast.type}`}>
              {toast.msg}
            </div>
          ))}
        </div>
      </main>
    );
  }

  if (viewMode === "history") {
    return (
      <main className="app">
        <section className="top-logo-row">
          <img
            src={LOGO_PATH}
            alt="Logo"
            className="top-logo"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          {renderTopControls({ showBackToWorkout: true })}
        </section>

        <section className="hero">
          <h1>My Historical Sessions</h1>
          <p>Select one of your completed or ongoing sessions and inspect stored IMU signals.</p>
          <div className="row">
            <button className="btn btn-main" onClick={() => loadMySessions()} disabled={historyBusy}>
              {historyBusy ? "Loading..." : "Refresh Sessions"}
            </button>
            <button className="btn btn-sub" onClick={downloadRandomIotJson} disabled={historyBusy}>
              Download IoT JSON
            </button>
            {historyAdminUserId && (
              <button
                className="btn btn-sub"
                onClick={() => {
                  setHistoryAdminUserId(null);
                  setHistorySessionId("");
                  setHistorySessions([]);
                  setHistorySamples([]);
                  setHistorySessionMeta(null);
                  setHistoryPredictions([]);
                  setHistoryPredMeta(null);
                  loadMySessions(null).catch(() => {});
                }}
              >
                Exit Admin View
              </button>
            )}
          </div>
          {historyAdminUserId && (
            <div className="chips" style={{ marginTop: "10px" }}>
              <span className="chip">Admin View: user #{historyAdminUserId}</span>
            </div>
          )}
        </section>

        <section className="panel">
          <h3 className="section-title">Choose Session</h3>
          <div className="history-picker-grid">
            <div className="history-picker-main">
              <label>Search</label>
              <div className="history-search-wrap">
                <input
                  value={historySearchQuery}
                  onChange={(e) => setHistorySearchQuery(e.target.value)}
                  onFocus={() => setHistorySearchFocused(true)}
                  onBlur={() => setTimeout(() => setHistorySearchFocused(false), 120)}
                  placeholder="Search by session # or exercise"
                />
                {historySearchFocused && historySearchQuery.trim() && historySuggestions.length > 0 && (
                  <div className="history-suggest-list">
                    {historySuggestions.map((session) => (
                      <button
                        key={session.session_id}
                        className="history-suggest-item"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectHistorySession(String(session.session_id))}
                      >
                        <strong>#{session.session_id}</strong> {formatExerciseLabel(session.exercise_name)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="history-sort-row">
                <div className="history-sort-field">
                  <label>Sort By</label>
                  <select value={historySortBy} onChange={(e) => setHistorySortBy(e.target.value)}>
                    <option value="date_time">Date/Time</option>
                    <option value="exercise_type">Exercise Type</option>
                    <option value="session_number">Session Number</option>
                  </select>
                </div>
                <div className="history-sort-field">
                  <label>Order</label>
                  <select value={historySortDir} onChange={(e) => setHistorySortDir(e.target.value)}>
                    <option value="desc">Descending</option>
                    <option value="asc">Ascending</option>
                  </select>
                </div>
              </div>
              <label>Session Results</label>
              <div className="history-session-list">
                {sortedHistorySessions.length === 0 ? (
                  <div className="history-session-empty">No sessions match your search.</div>
                ) : (
                  pagedHistorySessions.map((session) => (
                    (() => {
                      const sessionImage = getSessionExerciseImage(session.exercise_name);
                      return (
                        <button
                          key={session.session_id}
                            className={`history-session-item ${historySessionId === String(session.session_id) ? "active" : ""} ${sessionImage ? "has-image" : "no-image"}`}
                            style={sessionImage ? { "--session-image": `url(${sessionImage})` } : undefined}
                            onClick={() => selectHistorySession(String(session.session_id))}
                          >
                          <span className="history-session-copy">
                            <span className="history-session-title">#{session.session_id} {formatExerciseLabel(session.exercise_name)}</span>
                            <span className="history-session-meta">
                              {session.is_completed ? "completed" : "open"} | {session.sample_count} samples
                            </span>
                            <span className="history-session-meta">
                              {session.start_time ? new Date(session.start_time).toLocaleString() : "No start time"}
                            </span>
                          </span>
                          {!sessionImage && <span className="history-session-empty-image">No image</span>}
                        </button>
                      );
                    })()
                  ))
                )}
              </div>
              {sortedHistorySessions.length > 0 && (
                <div className="history-pagination">
                  <button
                    className="btn btn-sub"
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                    disabled={historyPage <= 1}
                  >
                    Previous
                  </button>
                  <span className="history-page-indicator">Page {historyPage} / {historyTotalPages}</span>
                  <button
                    className="btn btn-sub"
                    onClick={() => setHistoryPage((p) => Math.min(historyTotalPages, p + 1))}
                    disabled={historyPage >= historyTotalPages}
                  >
                    Next
                  </button>
                </div>
              )}
              <small className="history-picker-help">
                Pick a session to load IMU signals and model predictions.
              </small>
            </div>
            <div className="history-picker-stats">
              <span className="chip">Total: {historySessions.length}</span>
              <span className="chip">Completed: {historyCompletedCount}</span>
              <span className="chip">Matched: {sortedHistorySessions.length}</span>
              <span className="chip">Showing: {pagedHistorySessions.length}</span>
              <span className="chip">Loaded: {historySamples.length}</span>
            </div>
          </div>
        </section>

        <section className="panel">
          <h3 className="section-title">Session Info</h3>
          <div className="meta">
            <div>
              <small>Session ID</small>
              <strong>{historySessionMeta?.session_id ?? "-"}</strong>
            </div>
            <div>
              <small>Exercise</small>
              <strong>{formatExerciseLabel(historySessionMeta?.exercise_name)}</strong>
            </div>
            <div>
              <small>Start Time</small>
              <strong>{historySessionMeta?.start_time ? new Date(historySessionMeta.start_time).toLocaleString() : "-"}</strong>
            </div>
            <div>
              <small>Completed</small>
              <strong>{historySessionMeta ? (historySessionMeta.is_completed ? "Yes" : "No") : "-"}</strong>
            </div>
            <div>
              <small>Total Samples</small>
              <strong>{historySessionMeta?.total_samples ?? 0}</strong>
            </div>
            <div>
              <small>Loaded Samples</small>
              <strong>{historySamples.length}</strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <h3 className="section-title">Session Signals (Combined)</h3>
          <div className="chart-legend">
            {HISTORY_SIGNAL_SERIES.map((series) => (
              <span className="legend-item" key={series.key}>
                <span className="legend-dot" style={{ backgroundColor: series.color }} />
                {series.label}
              </span>
            ))}
          </div>
          <div className="chart-wrap">
            {historyCombinedMeta ? (
              <svg className="imu-chart" viewBox={`0 0 ${historyCombinedMeta.width} ${historyCombinedMeta.height}`} preserveAspectRatio="none">
                {historyCombinedMeta.lines.map((line) => (
                  <polyline
                    key={line.key}
                    points={line.points}
                    fill="none"
                    stroke={line.color}
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ))}
              </svg>
            ) : (
              <div className="chart-empty">No IMU data loaded for this session.</div>
            )}
          </div>
        </section>

        <section className="panel">
          <h3 className="section-title">DST Model Predictions</h3>
          <div className="meta">
            <div>
              <small>Accuracy</small>
              <strong>
                {historyModelAccuracy !== null
                  ? `${historyModelAccuracy}%`
                  : historyExpectedModelClass
                    ? "No predictions"
                    : "N/A for this exercise"}
              </strong>
            </div>
          </div>
          {!!historyPredMeta?.error && (
            <div className="status">DST inference error: {historyPredMeta.error}</div>
          )}
        </section>
      </main>
    );
  }

  if (!selectedEquipment) {
    return (
      <main className="app">
        <section className="top-logo-row">
          <img
            src={LOGO_PATH}
            alt="Logo"
            className="top-logo"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          {renderTopControls({ showBackToWorkout: false })}
        </section>

        <section className="hero">
          <h1>Select Equipment</h1>
          <p>Choose dumbbell or barbell first. Then you can pick exercises and record sessions separately.</p>
        </section>

        <section className="exercise-grid">
          {EQUIPMENT_OPTIONS.map((option, idx) => (
            <article key={option.id} className="card" style={{ animationDelay: `${idx * 45}ms` }}>
              <div className="exercise-thumb" style={{ color: option.color }}>
                <img
                  src={option.image}
                  alt={option.name}
                  className="exercise-image"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              </div>
              <h2 className="exercise-name" style={{ color: option.color }}>{option.name}</h2>
              <p className="exercise-note">{option.description}</p>
              <button className={`btn ${option.accent}`} onClick={() => setSelectedEquipment(option.id)}>
                Select Equipment
              </button>
            </article>
          ))}
        </section>
      </main>
    );
  }

  if (!selectedExercise) {
    return (
      <main className="app">
        <section className="top-logo-row">
          <img
            src={LOGO_PATH}
            alt="Logo"
            className="top-logo"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          {renderTopControls({ showBackToWorkout: false })}
        </section>

        <section className="hero">
          <h1>Select Your Exercise ({selectedEquipmentName})</h1>
          <p>Choose the movement and then connect BLE to stream and upload IMU data.</p>
          <button
            className="btn btn-sub hero-back-btn"
            onClick={() => {
              setSelectedEquipment(null);
              setSelectedExercise(null);
            }}
          >
            Back to Equipment
          </button>
        </section>

        <section className="exercise-grid">
          {visibleExercises.map((exercise, idx) => (
            <article key={exercise.id} className="card" style={{ animationDelay: `${idx * 45}ms` }}>
              <div className="exercise-thumb" style={{ color: exercise.color }}>
                <img
                  src={exercise.image}
                  alt={exercise.name}
                  className="exercise-image"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              </div>
              <h2 className="exercise-name" style={{ color: exercise.color }}>{exercise.name}</h2>
              <p className="exercise-note">{exercise.description}</p>
              <button className={`btn ${exercise.accent}`} onClick={() => setSelectedExercise(exercise)}>
                Select Exercise
              </button>
            </article>
          ))}
        </section>
      </main>
    );
  }

  return (
    <main className="app">
      <section className="top-logo-row">
        <img
          src={LOGO_PATH}
          alt="Logo"
          className="top-logo"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
        {renderTopControls({ showBackToWorkout: false })}
      </section>

      <section className="hero">
        <div className="heading-row">
          <div className="exercise-header-copy">
            <h1>{selectedExercise.name}</h1>
            <p>{selectedEquipmentName} flow: BLE notification stream and API ingestion dashboard.</p>
            <div className="row">
              <button className="btn btn-sub hero-back-btn" onClick={() => setSelectedExercise(null)}>
                Back to Exercises
              </button>
              <button
                className="btn btn-sub hero-back-btn"
                onClick={() => {
                  setSelectedEquipment(null);
                  setSelectedExercise(null);
                }}
              >
                Change Equipment
              </button>
            </div>
          </div>
          <div className="exercise-visual">
            <div className="exercise-image-card">
              <img src={selectedExercise.image} alt={selectedExercise.name} className="exercise-header-image" />
            </div>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="recording-strip">
          <span className={`recording-pill ${sessionId ? "on" : "off"}`}>
            {sessionId ? "Recording ON" : "Recording OFF"}
          </span>
          <span className={`recording-pill ${isConnected && notifyEnabled ? "on" : "off"}`}>
            BLE {isConnected && notifyEnabled ? "Connected" : "Disconnected"}
          </span>
          <span className="session-pill">Session #{sessionId || "-"}</span>
        </div>
        <div className="row">
          <button className={`btn ${isConnected ? "btn-green" : "btn-main"}`} onClick={async () => {
            try {
              await connectBle();
            } catch (err) {
              pushStatus(err.message, "error");
            }
          }} disabled={isConnected}>
            {isConnected ? "Connected" : "Connect BLE"}
          </button>

          <button className="btn btn-red" onClick={async () => {
            try {
              await disconnectBle();
            } catch (err) {
              pushStatus(err.message, "error");
            }
          }}>
            Disconnect
          </button>

          <button className="btn btn-purple" onClick={async () => {
            try {
              await startSession();
            } catch (err) {
              pushStatus(err.message, "error");
            }
          }}>
            Start Session
          </button>

          <button className="btn btn-main" onClick={async () => {
            try {
              await stopSession();
            } catch (err) {
              pushStatus(err.message, "error");
            }
          }}>
            Stop Session
          </button>

          <button className="btn btn-red" onClick={async () => {
            try {
              await deleteSession();
            } catch (err) {
              pushStatus(err.message, "error");
            }
          }} disabled={!lastFinishedSessionId}>
            Delete Last Finished Session
          </button>
        </div>

      </section>

      <section className="panel">
        <h3 className="section-title">Live IMU Graph</h3>
        <div className="chart-legend">
          {CHART_SERIES.map((series) => (
            <span className="legend-item" key={series.key}>
              <span className="legend-dot" style={{ backgroundColor: series.color }} />
              {series.label}
            </span>
          ))}
        </div>
        <div className="chart-wrap">
          {chartMeta ? (
            <svg className="imu-chart" viewBox={`0 0 ${chartMeta.width} ${chartMeta.height}`} preserveAspectRatio="none">
              {chartMeta.lines.map((line) => (
                <polyline
                  key={line.key}
                  points={line.points}
                  fill="none"
                  stroke={line.color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
            </svg>
          ) : (
            <div className="chart-empty">Waiting for IMU samples...</div>
          )}
        </div>
      </section>

      <section className="panel">
        <h3 className="section-title">Session Summary</h3>
        <div className="meta">
          <div>
            <small>Equipment</small>
            <strong>{selectedEquipmentName}</strong>
          </div>
          <div>
            <small>Exercise</small>
            <strong>{selectedExercise.name}</strong>
          </div>
          <div>
            <small>Session ID</small>
            <strong>{sessionId || "-"}</strong>
          </div>
          <div>
            <small>Last Finished Session</small>
            <strong>{lastFinishedSessionId || "-"}</strong>
          </div>
          <div>
            <small>Packets Decoded</small>
            <strong>{packetCount}</strong>
          </div>
          <div>
            <small>Packets / Second</small>
            <strong>{packetsPerSecond}</strong>
          </div>
          <div>
            <small>Samples Buffered</small>
            <strong>{bufferedCount}</strong>
          </div>
          <div>
            <small>Samples Uploaded</small>
            <strong>{uploadedCount}</strong>
          </div>
          <div>
            <small>Battery</small>
            <strong>{latestBattery ?? "-"}</strong>
          </div>
          <div>
            <small>Device Timestamp (ms)</small>
            <strong>{latestDeviceTimestampMs ?? "-"}</strong>
          </div>
          <div>
            <small>Device Time</small>
            <strong>
              {latestDeviceTime
                ? `${String(latestDeviceTime.hours).padStart(2, "0")}:${String(latestDeviceTime.minutes).padStart(2, "0")}:${String(latestDeviceTime.seconds).padStart(2, "0")} ${String(latestDeviceTime.date).padStart(2, "0")}/${String(latestDeviceTime.month).padStart(2, "0")}/${latestDeviceTime.year}`
                : "-"}
            </strong>
          </div>
          <div>
            <small>Weight</small>
            <strong>{latestWeight ?? "-"}</strong>
          </div>
          <div>
            <small>Machine ID</small>
            <strong>{latestMachineId ?? "-"}</strong>
          </div>
          <div>
            <small>BLE User Name</small>
            <strong>{latestUserName || "-"}</strong>
          </div>
        </div>
      </section>

      <section className="panel">
        <h3 className="section-title">Last Decoded Sample</h3>
        <pre className="sample">{lastSample ? JSON.stringify(lastSample, null, 2) : "No sample yet."}</pre>
      </section>
      <div className={`toast-stack ${viewMode === "history" ? "toast-center" : ""}`}>
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            {toast.msg}
          </div>
        ))}
      </div>
    </main>
  );
}


