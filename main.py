import os
import hashlib
import hmac
import secrets
from datetime import datetime
from pathlib import Path as FilePath
from typing import List, Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Path, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import BigInteger, Boolean, DateTime, Float, ForeignKey, Integer, String, Text, create_engine, delete, func, insert, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker
from starlette.staticfiles import StaticFiles
import uvicorn

try:
    import numpy as np
except ImportError:
    np = None

try:
    import joblib
except ImportError:
    joblib = None


# Edit this directly if you want to keep DB config in code.
# Example for XAMPP default MySQL user: "mysql+pymysql://root:@127.0.0.1:3306/imu_db"
DATABASE_URL_IN_CODE = "mysql+pymysql://API:API123@127.0.0.1:3306/imu_db"
DATABASE_URL = os.getenv("DATABASE_URL", DATABASE_URL_IN_CODE)

engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_recycle=3600)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sex: Mapped[str | None] = mapped_column(String(20), nullable=True)
    height_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    weight_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    activity_level: Mapped[str | None] = mapped_column(String(40), nullable=True)
    experience_level: Mapped[str | None] = mapped_column(String(40), nullable=True)
    goal: Mapped[str | None] = mapped_column(String(120), nullable=True)
    injuries: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_admin: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)


class AuthToken(Base):
    __tablename__ = "auth_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)


class ExerciseSession(Base):
    __tablename__ = "exercise_sessions"

    session_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    exercise_name: Mapped[str] = mapped_column(String(100), nullable=False)
    start_time: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    is_completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class IMUData(Base):
    __tablename__ = "imu_data"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("exercise_sessions.session_id", ondelete="CASCADE"), nullable=False, index=True
    )
    ts_micro: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    ax: Mapped[float] = mapped_column(Float, nullable=False)
    ay: Mapped[float] = mapped_column(Float, nullable=False)
    az: Mapped[float] = mapped_column(Float, nullable=False)
    gx: Mapped[float] = mapped_column(Float, nullable=False)
    gy: Mapped[float] = mapped_column(Float, nullable=False)
    gz: Mapped[float] = mapped_column(Float, nullable=False)


class StartSessionAutoRequest(BaseModel):
    exercise_name: str = Field(min_length=1, max_length=100)
    start_time: datetime | None = None


class StartSessionCustomRequest(BaseModel):
    session_id: int = Field(gt=0)
    exercise_name: str = Field(min_length=1, max_length=100)
    start_time: datetime | None = None


class SessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    session_id: int
    user_id: int | None = None
    exercise_name: str
    start_time: datetime
    is_completed: bool


class IMUSample(BaseModel):
    ts_micro: int = Field(ge=0)
    ax: float
    ay: float
    az: float
    gx: float
    gy: float
    gz: float


class IMUBatchRequest(BaseModel):
    samples: List[IMUSample] = Field(min_length=1, max_length=5000)


class IMUBatchResponse(BaseModel):
    session_id: int
    inserted: int


class CompleteSessionResponse(BaseModel):
    session_id: int
    is_completed: bool


class LastSessionResponse(BaseModel):
    last_session_id: int


class NextSessionResponse(BaseModel):
    next_session_id: int


class DeleteSessionResponse(BaseModel):
    session_id: int
    deleted_imu_rows: int
    deleted_session: bool


class SessionListItem(BaseModel):
    session_id: int
    exercise_name: str
    start_time: datetime
    is_completed: bool
    sample_count: int


class SessionListResponse(BaseModel):
    sessions: List[SessionListItem]


class SessionIMUHistoryResponse(BaseModel):
    session_id: int
    exercise_name: str
    start_time: datetime
    is_completed: bool
    total_samples: int
    samples: List[IMUSample]


class DSTPredictionItem(BaseModel):
    start_ts_micro: int
    end_ts_micro: int
    predicted_idx: int
    predicted_label: str
    confidence: float


class DSTPredictionResponse(BaseModel):
    session_id: int
    exercise_name: str
    model_loaded: bool
    model_name: str | None = None
    total_samples: int
    sample_rate_hz: int
    window: int
    stride: int
    total_windows: int
    class_names: List[str]
    predictions: List[DSTPredictionItem]
    error: str | None = None


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=100)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=6, max_length=255)
    full_name: str | None = Field(default=None, max_length=120)
    age: int | None = Field(default=None, ge=10, le=100)
    sex: Literal["male", "female", "other"]
    height_cm: float | None = Field(default=None, ge=80, le=260)
    weight_kg: float | None = Field(default=None, ge=25, le=350)
    activity_level: Literal["sedentary", "light", "moderate", "very_active", "athlete"]
    experience_level: Literal["beginner", "intermediate", "advanced"]
    goal: Literal["fat_loss", "muscle_gain", "strength", "endurance", "general_fitness", "rehab"]
    injuries: str | None = Field(default=None, max_length=2000)


class LoginRequest(BaseModel):
    username_or_email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=6, max_length=255)


class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    full_name: str | None = None
    age: int | None = None
    sex: str | None = None
    height_cm: float | None = None
    weight_kg: float | None = None
    bmi: float | None = None
    activity_level: str | None = None
    experience_level: str | None = None
    goal: str | None = None
    injuries: str | None = None
    is_admin: bool = False
    created_at: datetime


class AuthResponse(BaseModel):
    token: str
    user: UserResponse


class UpdateProfileRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    age: int | None = Field(default=None, ge=10, le=100)
    sex: Literal["male", "female", "other"] | None = None
    height_cm: float | None = Field(default=None, ge=80, le=260)
    weight_kg: float | None = Field(default=None, ge=25, le=350)
    activity_level: Literal["sedentary", "light", "moderate", "very_active", "athlete"] | None = None
    experience_level: Literal["beginner", "intermediate", "advanced"] | None = None
    goal: Literal["fat_loss", "muscle_gain", "strength", "endurance", "general_fitness", "rehab"] | None = None
    injuries: str | None = Field(default=None, max_length=2000)


class AdminUserListItem(BaseModel):
    id: int
    username: str
    email: str
    full_name: str | None = None
    age: int | None = None
    sex: str | None = None
    height_cm: float | None = None
    weight_kg: float | None = None
    activity_level: str | None = None
    experience_level: str | None = None
    goal: str | None = None
    injuries: str | None = None
    is_admin: bool
    created_at: datetime
    session_count: int
    sample_count: int


class AdminUsersResponse(BaseModel):
    users: List[AdminUserListItem]


class AdminUserUpdateRequest(BaseModel):
    username: str | None = Field(default=None, min_length=3, max_length=100)
    email: str | None = Field(default=None, min_length=5, max_length=255)
    password: str | None = Field(default=None, min_length=6, max_length=255)
    full_name: str | None = Field(default=None, max_length=120)
    age: int | None = Field(default=None, ge=10, le=100)
    sex: Literal["male", "female", "other"] | None = None
    height_cm: float | None = Field(default=None, ge=80, le=260)
    weight_kg: float | None = Field(default=None, ge=25, le=350)
    activity_level: Literal["sedentary", "light", "moderate", "very_active", "athlete"] | None = None
    experience_level: Literal["beginner", "intermediate", "advanced"] | None = None
    goal: Literal["fat_loss", "muscle_gain", "strength", "endurance", "general_fitness", "rehab"] | None = None
    injuries: str | None = Field(default=None, max_length=2000)
    is_admin: bool | None = None


class AdminOverviewResponse(BaseModel):
    total_users: int
    total_sessions: int
    total_samples: int


class AdminDeleteUserResponse(BaseModel):
    user_id: int
    deleted_user: bool
    deleted_sessions: int
    deleted_imu_rows: int
    deleted_tokens: int


class AdminLiveUserStatus(BaseModel):
    user_id: int
    username: str
    active_session_id: int | None = None
    active_exercise_name: str | None = None
    active_sample_count: int = 0
    active_last_imu_id: int | None = None


class AdminLiveStatusResponse(BaseModel):
    items: List[AdminLiveUserStatus]


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


app = FastAPI(title="IMU Data API", version="1.0.0")
FRONTEND_DIR = FilePath(__file__).parent / "frontend"
STATIC_DIR = FRONTEND_DIR / "dist"
DST_ARTIFACT_PATH = (FilePath(__file__).resolve().parent.parent / "realtime_api" / "artifacts" / "dst_fft_classifier.joblib")

DEFAULT_IMU_COLS = ["ax", "ay", "az", "gx", "gy", "gz"]
DEFAULT_BANDS = [(0.3, 1.0), (1.0, 2.0), (2.0, 4.0), (4.0, 8.0)]

_dst_bundle_cache = None
_dst_bundle_error = None

if STATIC_DIR.exists():
    app.mount("/app", StaticFiles(directory=STATIC_DIR, html=True), name="app")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "http://127.0.0.1:8000",
        "http://localhost:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        user_id_exists = conn.execute(
            text(
                """
                SELECT COUNT(*) FROM information_schema.columns
                WHERE table_schema = DATABASE()
                  AND table_name = 'exercise_sessions'
                  AND column_name = 'user_id'
                """
            )
        ).scalar_one()
        if not user_id_exists:
            conn.execute(text("ALTER TABLE exercise_sessions ADD COLUMN user_id INT NULL"))
            conn.execute(text("CREATE INDEX ix_exercise_sessions_user_id ON exercise_sessions(user_id)"))
            conn.execute(
                text(
                    """
                    ALTER TABLE exercise_sessions
                    ADD CONSTRAINT fk_exercise_sessions_user_id
                    FOREIGN KEY (user_id) REFERENCES users(id)
                    ON DELETE SET NULL
                    """
                )
            )
        user_columns = [
            ("full_name", "VARCHAR(120) NULL"),
            ("age", "INT NULL"),
            ("sex", "VARCHAR(20) NULL"),
            ("height_cm", "FLOAT NULL"),
            ("weight_kg", "FLOAT NULL"),
            ("activity_level", "VARCHAR(40) NULL"),
            ("experience_level", "VARCHAR(40) NULL"),
            ("goal", "VARCHAR(120) NULL"),
            ("injuries", "TEXT NULL"),
            ("is_admin", "TINYINT(1) NOT NULL DEFAULT 0"),
        ]
        for column_name, ddl in user_columns:
            exists = conn.execute(
                text(
                    """
                    SELECT COUNT(*) FROM information_schema.columns
                    WHERE table_schema = DATABASE()
                      AND table_name = 'users'
                      AND column_name = :column_name
                    """
                ),
                {"column_name": column_name},
            ).scalar_one()
            if not exists:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {column_name} {ddl}"))

        admin_usernames = [x.strip() for x in os.getenv("ADMIN_USERNAMES", "").split(",") if x.strip()]
        admin_emails = [x.strip().lower() for x in os.getenv("ADMIN_EMAILS", "").split(",") if x.strip()]
        for username in admin_usernames:
            conn.execute(
                text("UPDATE users SET is_admin = 1 WHERE username = :username"),
                {"username": username},
            )
        for email in admin_emails:
            conn.execute(
                text("UPDATE users SET is_admin = 1 WHERE email = :email"),
                {"email": email},
            )


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.sha256((salt + password).encode("utf-8")).hexdigest()
    return f"{salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, digest = stored.split("$", 1)
    except ValueError:
        return False
    check = hashlib.sha256((salt + password).encode("utf-8")).hexdigest()
    return hmac.compare_digest(check, digest)


def get_current_user(
    db: Session = Depends(get_db),
    x_auth_token: str | None = Header(default=None),
) -> User:
    if not x_auth_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="missing auth token")
    token_row = db.scalar(select(AuthToken).where(AuthToken.token == x_auth_token))
    if not token_row:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid auth token")
    user = db.get(User, token_row.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid auth token")
    return user


def build_user_response(user: User) -> UserResponse:
    bmi = None
    if user.height_cm and user.weight_kg and user.height_cm > 0:
        height_m = user.height_cm / 100.0
        bmi = round(user.weight_kg / (height_m * height_m), 2)
    return UserResponse(
        id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        age=user.age,
        sex=user.sex,
        height_cm=user.height_cm,
        weight_kg=user.weight_kg,
        bmi=bmi,
        activity_level=user.activity_level,
        experience_level=user.experience_level,
        goal=user.goal,
        injuries=user.injuries,
        is_admin=bool(user.is_admin),
        created_at=user.created_at,
    )


def get_current_admin(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="admin access required")
    return current_user


def _band_power(freqs, mag, f_lo: float, f_hi: float) -> float:
    mask = (freqs >= f_lo) & (freqs < f_hi)
    if not np.any(mask):
        return 0.0
    return float(np.sum(mag[mask]))


def _window_to_dst_features(window, sample_rate_hz: int, bands):
    mean = window.mean(axis=0)
    std = window.std(axis=0) + 1e-6
    window_norm = (window - mean) / std

    feats = {}
    freqs = np.fft.rfftfreq(len(window_norm), d=1.0 / sample_rate_hz)

    acc_total = 0.0
    gyro_total = 0.0

    for i, sig in enumerate(DEFAULT_IMU_COLS):
        x = window_norm[:, i]
        x = x - x.mean()
        mag = np.abs(np.fft.rfft(x))

        peak_idx = int(np.argmax(mag[1:]) + 1) if len(mag) > 1 else 0
        feats[f"{sig}_peak_freq"] = float(freqs[peak_idx])
        feats[f"{sig}_peak_mag"] = float(mag[peak_idx])
        total_power = float(np.sum(mag))
        feats[f"{sig}_total_power"] = total_power

        for f_lo, f_hi in bands:
            tag = f"{f_lo:g}_{f_hi:g}".replace(".", "p")
            feats[f"{sig}_band_{tag}"] = _band_power(freqs, mag, f_lo, f_hi)

        if sig.startswith("a"):
            acc_total += total_power
        else:
            gyro_total += total_power

    feats["gyro_to_acc_power_ratio"] = float(gyro_total / (acc_total + 1e-9))
    return feats


def _load_dst_bundle():
    global _dst_bundle_cache, _dst_bundle_error

    if _dst_bundle_cache is not None:
        return _dst_bundle_cache, None
    if _dst_bundle_error is not None:
        return None, _dst_bundle_error

    if np is None:
        _dst_bundle_error = "numpy is not installed"
        return None, _dst_bundle_error
    if joblib is None:
        _dst_bundle_error = "joblib is not installed"
        return None, _dst_bundle_error
    if not DST_ARTIFACT_PATH.exists():
        _dst_bundle_error = f"DST artifact not found: {DST_ARTIFACT_PATH}"
        return None, _dst_bundle_error

    try:
        artifact = joblib.load(str(DST_ARTIFACT_PATH))
        bundle = {
            "model": artifact["model"],
            "feature_cols": list(artifact["feature_cols"]),
            "class_names": list(artifact["exercise_names"]),
            "config": dict(artifact.get("config", {})),
            "model_name": DST_ARTIFACT_PATH.name,
        }
        _dst_bundle_cache = bundle
        return bundle, None
    except Exception as exc:
        _dst_bundle_error = f"failed to load DST artifact: {exc}"
        return None, _dst_bundle_error


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/", include_in_schema=False)
def root():
    if STATIC_DIR.exists():
        return RedirectResponse(url="/app")
    return {
        "message": "IMU Data API is running. Build frontend with `cd frontend && npm install && npm run build`."
    }


@app.post("/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def auth_register(payload: RegisterRequest, db: Session = Depends(get_db)):
    username = payload.username.strip()
    email = payload.email.strip().lower()
    if not username or not email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="username/email required")

    existing = db.scalar(select(User).where((User.username == username) | (User.email == email)))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="username or email already exists")

    user = User(
        username=username,
        email=email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip() if payload.full_name else None,
        age=payload.age,
        sex=payload.sex,
        height_cm=payload.height_cm,
        weight_kg=payload.weight_kg,
        activity_level=payload.activity_level,
        experience_level=payload.experience_level,
        goal=payload.goal,
        injuries=payload.injuries.strip() if payload.injuries else None,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = secrets.token_urlsafe(32)
    db.add(AuthToken(user_id=user.id, token=token))
    db.commit()

    return AuthResponse(token=token, user=build_user_response(user))


@app.post("/auth/login", response_model=AuthResponse)
def auth_login(payload: LoginRequest, db: Session = Depends(get_db)):
    lookup = payload.username_or_email.strip()
    user = db.scalar(select(User).where((User.username == lookup) | (User.email == lookup.lower())))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid credentials")

    token = secrets.token_urlsafe(32)
    db.add(AuthToken(user_id=user.id, token=token))
    db.commit()
    return AuthResponse(token=token, user=build_user_response(user))


@app.get("/auth/me", response_model=UserResponse)
def auth_me(current_user: User = Depends(get_current_user)):
    return build_user_response(current_user)


@app.post("/auth/logout")
def auth_logout(
    db: Session = Depends(get_db),
    x_auth_token: str | None = Header(default=None),
):
    if not x_auth_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="missing auth token")
    db.execute(delete(AuthToken).where(AuthToken.token == x_auth_token))
    db.commit()
    return {"ok": True}


@app.patch("/users/me/profile", response_model=UserResponse)
def update_my_profile(
    payload: UpdateProfileRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        if value == "":
            value = None
        setattr(current_user, key, value)
    db.commit()
    db.refresh(current_user)
    return build_user_response(current_user)


@app.get("/admin/overview", response_model=AdminOverviewResponse)
def admin_overview(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    total_users = db.scalar(select(func.count(User.id))) or 0
    total_sessions = db.scalar(select(func.count(ExerciseSession.session_id))) or 0
    total_samples = db.scalar(select(func.count(IMUData.id))) or 0
    return AdminOverviewResponse(
        total_users=int(total_users),
        total_sessions=int(total_sessions),
        total_samples=int(total_samples),
    )


@app.get("/admin/users", response_model=AdminUsersResponse)
def admin_list_users(
    q: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=200, ge=1, le=1000),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    stmt = (
        select(
            User.id,
            User.username,
            User.email,
            User.full_name,
            User.age,
            User.sex,
            User.height_cm,
            User.weight_kg,
            User.activity_level,
            User.experience_level,
            User.goal,
            User.injuries,
            User.is_admin,
            User.created_at,
            func.count(func.distinct(ExerciseSession.session_id)).label("session_count"),
            func.count(IMUData.id).label("sample_count"),
        )
        .outerjoin(ExerciseSession, ExerciseSession.user_id == User.id)
        .outerjoin(IMUData, IMUData.session_id == ExerciseSession.session_id)
        .group_by(
            User.id,
            User.username,
            User.email,
            User.full_name,
            User.age,
            User.sex,
            User.height_cm,
            User.weight_kg,
            User.activity_level,
            User.experience_level,
            User.goal,
            User.injuries,
            User.is_admin,
            User.created_at,
        )
        .order_by(User.id.desc())
        .limit(limit)
    )
    if q:
        query = q.strip().lower()
        if query:
            stmt = stmt.where(
                func.lower(User.username).like(f"%{query}%")
                | func.lower(User.email).like(f"%{query}%")
            )

    rows = db.execute(stmt).all()
    users = [
        AdminUserListItem(
            id=int(row.id),
            username=row.username,
            email=row.email,
            full_name=row.full_name,
            age=row.age,
            sex=row.sex,
            height_cm=row.height_cm,
            weight_kg=row.weight_kg,
            activity_level=row.activity_level,
            experience_level=row.experience_level,
            goal=row.goal,
            injuries=row.injuries,
            is_admin=bool(row.is_admin),
            created_at=row.created_at,
            session_count=int(row.session_count or 0),
            sample_count=int(row.sample_count or 0),
        )
        for row in rows
    ]
    return AdminUsersResponse(users=users)


@app.patch("/admin/users/{user_id}", response_model=UserResponse)
def admin_update_user(
    payload: AdminUserUpdateRequest,
    user_id: int = Path(gt=0),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="user not found")

    updates = payload.model_dump(exclude_unset=True)

    if "username" in updates and updates["username"] is not None:
        username = updates["username"].strip()
        if not username:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="username cannot be empty")
        existing = db.scalar(select(User).where(User.username == username, User.id != user_id))
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="username already exists")
        target.username = username

    if "email" in updates and updates["email"] is not None:
        email = updates["email"].strip().lower()
        if not email:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="email cannot be empty")
        existing = db.scalar(select(User).where(User.email == email, User.id != user_id))
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="email already exists")
        target.email = email

    if "password" in updates and updates["password"]:
        target.password_hash = hash_password(updates["password"])

    for key in [
        "full_name",
        "age",
        "sex",
        "height_cm",
        "weight_kg",
        "activity_level",
        "experience_level",
        "goal",
        "injuries",
        "is_admin",
    ]:
        if key in updates:
            value = updates[key]
            if isinstance(value, str):
                value = value.strip()
            if value == "":
                value = None
            setattr(target, key, value)

    db.commit()
    db.refresh(target)
    return build_user_response(target)


@app.delete("/admin/users/{user_id}", response_model=AdminDeleteUserResponse)
def admin_delete_user(
    user_id: int = Path(gt=0),
    db: Session = Depends(get_db),
    admin_user: User = Depends(get_current_admin),
):
    if admin_user.id == user_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="cannot delete your own admin account")

    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="user not found")

    session_ids = db.scalars(
        select(ExerciseSession.session_id).where(ExerciseSession.user_id == user_id)
    ).all()

    deleted_imu_rows = 0
    if session_ids:
        imu_result = db.execute(delete(IMUData).where(IMUData.session_id.in_(session_ids)))
        deleted_imu_rows = int(imu_result.rowcount or 0)

    session_result = db.execute(delete(ExerciseSession).where(ExerciseSession.user_id == user_id))
    token_result = db.execute(delete(AuthToken).where(AuthToken.user_id == user_id))
    user_result = db.execute(delete(User).where(User.id == user_id))
    db.commit()

    return AdminDeleteUserResponse(
        user_id=user_id,
        deleted_user=(user_result.rowcount or 0) > 0,
        deleted_sessions=int(session_result.rowcount or 0),
        deleted_imu_rows=deleted_imu_rows,
        deleted_tokens=int(token_result.rowcount or 0),
    )


@app.get("/admin/users/{user_id}/sessions", response_model=SessionListResponse)
def admin_list_user_sessions(
    user_id: int = Path(gt=0),
    limit: int = Query(default=300, ge=1, le=2000),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="user not found")

    rows = db.execute(
        select(
            ExerciseSession.session_id,
            ExerciseSession.exercise_name,
            ExerciseSession.start_time,
            ExerciseSession.is_completed,
            func.count(IMUData.id).label("sample_count"),
        )
        .outerjoin(IMUData, IMUData.session_id == ExerciseSession.session_id)
        .where(ExerciseSession.user_id == user_id)
        .group_by(
            ExerciseSession.session_id,
            ExerciseSession.exercise_name,
            ExerciseSession.start_time,
            ExerciseSession.is_completed,
        )
        .order_by(ExerciseSession.session_id.desc())
        .limit(limit)
    ).all()

    sessions = [
        SessionListItem(
            session_id=row.session_id,
            exercise_name=row.exercise_name,
            start_time=row.start_time,
            is_completed=bool(row.is_completed),
            sample_count=int(row.sample_count or 0),
        )
        for row in rows
    ]
    return SessionListResponse(sessions=sessions)


@app.get("/admin/sessions/{session_id}/imu", response_model=SessionIMUHistoryResponse)
def admin_get_session_imu_history(
    session_id: int = Path(gt=0),
    limit: int = Query(default=20000, ge=1, le=200000),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    session_row = db.get(ExerciseSession, session_id)
    if not session_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="session not found")

    total_samples = db.scalar(
        select(func.count(IMUData.id)).where(IMUData.session_id == session_id)
    ) or 0

    imu_rows = db.scalars(
        select(IMUData)
        .where(IMUData.session_id == session_id)
        .order_by(IMUData.ts_micro.asc())
        .limit(limit)
    ).all()

    samples = [
        IMUSample(
            ts_micro=row.ts_micro,
            ax=row.ax,
            ay=row.ay,
            az=row.az,
            gx=row.gx,
            gy=row.gy,
            gz=row.gz,
        )
        for row in imu_rows
    ]

    return SessionIMUHistoryResponse(
        session_id=session_row.session_id,
        exercise_name=session_row.exercise_name,
        start_time=session_row.start_time,
        is_completed=session_row.is_completed,
        total_samples=int(total_samples),
        samples=samples,
    )


@app.get("/admin/sessions/{session_id}/dst-predictions", response_model=DSTPredictionResponse)
def admin_get_session_dst_predictions(
    session_id: int = Path(gt=0),
    max_windows: int = Query(default=5000, ge=1, le=20000),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    session_row = db.get(ExerciseSession, session_id)
    if not session_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="session not found")

    total_samples = db.scalar(
        select(func.count(IMUData.id)).where(IMUData.session_id == session_id)
    ) or 0

    bundle, bundle_error = _load_dst_bundle()
    if bundle is None:
        return DSTPredictionResponse(
            session_id=session_row.session_id,
            exercise_name=session_row.exercise_name,
            model_loaded=False,
            model_name=None,
            total_samples=int(total_samples),
            sample_rate_hz=50,
            window=128,
            stride=16,
            total_windows=0,
            class_names=[],
            predictions=[],
            error=bundle_error,
        )

    cfg = bundle["config"]
    sample_rate_hz = int(cfg.get("sample_rate_hz", 50))
    window = int(cfg.get("window", 128))
    stride = int(cfg.get("stride", 16))
    bands = [tuple(x) for x in cfg.get("bands", DEFAULT_BANDS)]

    needed_samples = window + max(0, max_windows - 1) * stride
    imu_rows = db.scalars(
        select(IMUData)
        .where(IMUData.session_id == session_id)
        .order_by(IMUData.ts_micro.asc())
        .limit(needed_samples)
    ).all()

    if len(imu_rows) < window:
        return DSTPredictionResponse(
            session_id=session_row.session_id,
            exercise_name=session_row.exercise_name,
            model_loaded=True,
            model_name=bundle["model_name"],
            total_samples=int(total_samples),
            sample_rate_hz=sample_rate_hz,
            window=window,
            stride=stride,
            total_windows=0,
            class_names=bundle["class_names"],
            predictions=[],
            error=None,
        )

    arr = np.array(
        [[r.ax, r.ay, r.az, r.gx, r.gy, r.gz] for r in imu_rows],
        dtype=np.float32,
    )
    ts = np.array([int(r.ts_micro) for r in imu_rows], dtype=np.int64)

    predictions = []
    model = bundle["model"]
    feature_cols = bundle["feature_cols"]
    class_names = bundle["class_names"]

    for start in range(0, len(arr) - window + 1, stride):
        end = start + window
        feat_dict = _window_to_dst_features(arr[start:end], sample_rate_hz, bands)
        x = np.array([feat_dict.get(col, 0.0) for col in feature_cols], dtype=np.float32).reshape(1, -1)

        if hasattr(model, "predict_proba"):
            probs = model.predict_proba(x)[0]
            pred_idx = int(np.argmax(probs))
            confidence = float(probs[pred_idx])
        else:
            pred_idx = int(model.predict(x)[0])
            confidence = 1.0

        label = class_names[pred_idx] if pred_idx < len(class_names) else f"class_{pred_idx}"
        predictions.append(
            DSTPredictionItem(
                start_ts_micro=int(ts[start]),
                end_ts_micro=int(ts[end - 1]),
                predicted_idx=pred_idx,
                predicted_label=label,
                confidence=confidence,
            )
        )
        if len(predictions) >= max_windows:
            break

    return DSTPredictionResponse(
        session_id=session_row.session_id,
        exercise_name=session_row.exercise_name,
        model_loaded=True,
        model_name=bundle["model_name"],
        total_samples=int(total_samples),
        sample_rate_hz=sample_rate_hz,
        window=window,
        stride=stride,
        total_windows=len(predictions),
        class_names=class_names,
        predictions=predictions,
        error=None,
    )


@app.delete("/admin/sessions/{session_id}", response_model=DeleteSessionResponse)
def admin_delete_session(
    session_id: int = Path(gt=0),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    session_row = db.get(ExerciseSession, session_id)
    if not session_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="session not found")

    imu_result = db.execute(delete(IMUData).where(IMUData.session_id == session_id))
    session_result = db.execute(delete(ExerciseSession).where(ExerciseSession.session_id == session_id))
    db.commit()

    return DeleteSessionResponse(
        session_id=session_id,
        deleted_imu_rows=imu_result.rowcount or 0,
        deleted_session=(session_result.rowcount or 0) > 0,
    )


@app.get("/admin/live-status", response_model=AdminLiveStatusResponse)
def admin_live_status(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    users = db.scalars(select(User).order_by(User.id.asc())).all()
    items: List[AdminLiveUserStatus] = []

    for user in users:
        active_session = db.execute(
            select(
                ExerciseSession.session_id,
                ExerciseSession.exercise_name,
            )
            .where(
                ExerciseSession.user_id == user.id,
                ExerciseSession.is_completed.is_(False),
            )
            .order_by(ExerciseSession.start_time.desc())
            .limit(1)
        ).first()

        if not active_session:
            items.append(
                AdminLiveUserStatus(
                    user_id=user.id,
                    username=user.username,
                )
            )
            continue

        active_stats = db.execute(
            select(
                func.count(IMUData.id).label("sample_count"),
                func.max(IMUData.id).label("last_imu_id"),
            )
            .where(IMUData.session_id == active_session.session_id)
        ).first()

        items.append(
            AdminLiveUserStatus(
                user_id=user.id,
                username=user.username,
                active_session_id=int(active_session.session_id),
                active_exercise_name=active_session.exercise_name,
                active_sample_count=int((active_stats.sample_count if active_stats else 0) or 0),
                active_last_imu_id=int(active_stats.last_imu_id) if active_stats and active_stats.last_imu_id is not None else None,
            )
        )

    return AdminLiveStatusResponse(items=items)


@app.post("/sessions/start", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
def start_session_auto(
    payload: StartSessionAutoRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_row = ExerciseSession(
        user_id=current_user.id,
        exercise_name=payload.exercise_name,
        start_time=payload.start_time or datetime.utcnow(),
        is_completed=False,
    )
    db.add(session_row)
    db.commit()
    db.refresh(session_row)
    return session_row


@app.post("/sessions/start-with-id", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
def start_session_custom(
    payload: StartSessionCustomRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = db.get(ExerciseSession, payload.session_id)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"session_id {payload.session_id} already exists",
        )

    session_row = ExerciseSession(
        session_id=payload.session_id,
        user_id=current_user.id,
        exercise_name=payload.exercise_name,
        start_time=payload.start_time or datetime.utcnow(),
        is_completed=False,
    )
    db.add(session_row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"session_id {payload.session_id} already exists",
        )
    db.refresh(session_row)
    return session_row


@app.post("/sessions/{session_id}/imu/batch", response_model=IMUBatchResponse, status_code=status.HTTP_201_CREATED)
def ingest_imu_batch(
    payload: IMUBatchRequest,
    session_id: int = Path(gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_row = db.get(ExerciseSession, session_id)
    if not session_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="session not found")
    if session_row.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="session does not belong to user")

    rows = [
        {
            "session_id": session_id,
            "ts_micro": sample.ts_micro,
            "ax": sample.ax,
            "ay": sample.ay,
            "az": sample.az,
            "gx": sample.gx,
            "gy": sample.gy,
            "gz": sample.gz,
        }
        for sample in payload.samples
    ]
    db.execute(insert(IMUData), rows)
    db.commit()
    return IMUBatchResponse(session_id=session_id, inserted=len(rows))


@app.get("/sessions/mine", response_model=SessionListResponse)
def list_my_sessions(
    limit: int = Query(default=100, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = db.execute(
        select(
            ExerciseSession.session_id,
            ExerciseSession.exercise_name,
            ExerciseSession.start_time,
            ExerciseSession.is_completed,
            func.count(IMUData.id).label("sample_count"),
        )
        .outerjoin(IMUData, IMUData.session_id == ExerciseSession.session_id)
        .where(ExerciseSession.user_id == current_user.id)
        .group_by(
            ExerciseSession.session_id,
            ExerciseSession.exercise_name,
            ExerciseSession.start_time,
            ExerciseSession.is_completed,
        )
        .order_by(ExerciseSession.session_id.desc())
        .limit(limit)
    ).all()

    sessions = [
        SessionListItem(
            session_id=row.session_id,
            exercise_name=row.exercise_name,
            start_time=row.start_time,
            is_completed=bool(row.is_completed),
            sample_count=int(row.sample_count or 0),
        )
        for row in rows
    ]
    return SessionListResponse(sessions=sessions)


@app.get("/sessions/{session_id}/imu", response_model=SessionIMUHistoryResponse)
def get_session_imu_history(
    session_id: int = Path(gt=0),
    limit: int = Query(default=20000, ge=1, le=200000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_row = db.get(ExerciseSession, session_id)
    if not session_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="session not found")
    if session_row.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="session does not belong to user")

    total_samples = db.scalar(
        select(func.count(IMUData.id)).where(IMUData.session_id == session_id)
    ) or 0

    imu_rows = db.scalars(
        select(IMUData)
        .where(IMUData.session_id == session_id)
        .order_by(IMUData.ts_micro.asc())
        .limit(limit)
    ).all()

    samples = [
        IMUSample(
            ts_micro=row.ts_micro,
            ax=row.ax,
            ay=row.ay,
            az=row.az,
            gx=row.gx,
            gy=row.gy,
            gz=row.gz,
        )
        for row in imu_rows
    ]

    return SessionIMUHistoryResponse(
        session_id=session_row.session_id,
        exercise_name=session_row.exercise_name,
        start_time=session_row.start_time,
        is_completed=session_row.is_completed,
        total_samples=int(total_samples),
        samples=samples,
    )


@app.get("/sessions/{session_id}/dst-predictions", response_model=DSTPredictionResponse)
def get_session_dst_predictions(
    session_id: int = Path(gt=0),
    max_windows: int = Query(default=5000, ge=1, le=20000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_row = db.get(ExerciseSession, session_id)
    if not session_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="session not found")
    if session_row.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="session does not belong to user")

    total_samples = db.scalar(
        select(func.count(IMUData.id)).where(IMUData.session_id == session_id)
    ) or 0

    bundle, bundle_error = _load_dst_bundle()
    if bundle is None:
        return DSTPredictionResponse(
            session_id=session_row.session_id,
            exercise_name=session_row.exercise_name,
            model_loaded=False,
            model_name=None,
            total_samples=int(total_samples),
            sample_rate_hz=50,
            window=128,
            stride=16,
            total_windows=0,
            class_names=[],
            predictions=[],
            error=bundle_error,
        )

    cfg = bundle["config"]
    sample_rate_hz = int(cfg.get("sample_rate_hz", 50))
    window = int(cfg.get("window", 128))
    stride = int(cfg.get("stride", 16))
    bands = [tuple(x) for x in cfg.get("bands", DEFAULT_BANDS)]

    needed_samples = window + max(0, max_windows - 1) * stride
    imu_rows = db.scalars(
        select(IMUData)
        .where(IMUData.session_id == session_id)
        .order_by(IMUData.ts_micro.asc())
        .limit(needed_samples)
    ).all()

    if len(imu_rows) < window:
        return DSTPredictionResponse(
            session_id=session_row.session_id,
            exercise_name=session_row.exercise_name,
            model_loaded=True,
            model_name=bundle["model_name"],
            total_samples=int(total_samples),
            sample_rate_hz=sample_rate_hz,
            window=window,
            stride=stride,
            total_windows=0,
            class_names=bundle["class_names"],
            predictions=[],
            error=None,
        )

    arr = np.array(
        [[r.ax, r.ay, r.az, r.gx, r.gy, r.gz] for r in imu_rows],
        dtype=np.float32,
    )
    ts = np.array([int(r.ts_micro) for r in imu_rows], dtype=np.int64)

    predictions = []
    model = bundle["model"]
    feature_cols = bundle["feature_cols"]
    class_names = bundle["class_names"]

    for start in range(0, len(arr) - window + 1, stride):
        end = start + window
        feat_dict = _window_to_dst_features(arr[start:end], sample_rate_hz, bands)
        x = np.array([feat_dict.get(col, 0.0) for col in feature_cols], dtype=np.float32).reshape(1, -1)

        if hasattr(model, "predict_proba"):
            probs = model.predict_proba(x)[0]
            pred_idx = int(np.argmax(probs))
            confidence = float(probs[pred_idx])
        else:
            pred_idx = int(model.predict(x)[0])
            confidence = 1.0

        label = class_names[pred_idx] if pred_idx < len(class_names) else f"class_{pred_idx}"
        predictions.append(
            DSTPredictionItem(
                start_ts_micro=int(ts[start]),
                end_ts_micro=int(ts[end - 1]),
                predicted_idx=pred_idx,
                predicted_label=label,
                confidence=confidence,
            )
        )
        if len(predictions) >= max_windows:
            break

    return DSTPredictionResponse(
        session_id=session_row.session_id,
        exercise_name=session_row.exercise_name,
        model_loaded=True,
        model_name=bundle["model_name"],
        total_samples=int(total_samples),
        sample_rate_hz=sample_rate_hz,
        window=window,
        stride=stride,
        total_windows=len(predictions),
        class_names=class_names,
        predictions=predictions,
        error=None,
    )


@app.post("/sessions/{session_id}/complete", response_model=CompleteSessionResponse)
def complete_session(
    session_id: int = Path(gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_row = db.get(ExerciseSession, session_id)
    if not session_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="session not found")
    if session_row.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="session does not belong to user")

    session_row.is_completed = True
    db.commit()
    return CompleteSessionResponse(session_id=session_id, is_completed=True)


@app.get("/sessions/last", response_model=LastSessionResponse)
def get_last_session(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    last_session_id = db.scalar(select(func.max(ExerciseSession.session_id)).where(ExerciseSession.user_id == current_user.id))
    return LastSessionResponse(last_session_id=last_session_id or 0)


@app.get("/sessions/next-id", response_model=NextSessionResponse)
def get_next_session_id(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_ids = db.scalars(
        select(ExerciseSession.session_id)
        .where(ExerciseSession.user_id == current_user.id)
        .order_by(ExerciseSession.session_id)
    ).all()
    expected = 1
    for current in session_ids:
        if current > expected:
            break
        if current == expected:
            expected += 1
    return NextSessionResponse(next_session_id=expected)


@app.delete("/sessions/{session_id}", response_model=DeleteSessionResponse)
def delete_session(
    session_id: int = Path(gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_row = db.get(ExerciseSession, session_id)
    if not session_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="session not found")
    if session_row.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="session does not belong to user")

    imu_result = db.execute(delete(IMUData).where(IMUData.session_id == session_id))
    session_result = db.execute(delete(ExerciseSession).where(ExerciseSession.session_id == session_id))
    db.commit()

    return DeleteSessionResponse(
        session_id=session_id,
        deleted_imu_rows=imu_result.rowcount or 0,
        deleted_session=(session_result.rowcount or 0) > 0,
    )


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
