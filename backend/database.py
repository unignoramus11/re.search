from sqlmodel import SQLModel, create_engine, Session
import os

sqlite_file_name = os.getenv("SQLITE_DB_PATH", "database.db")
sqlite_url = f"sqlite:///{sqlite_file_name}"

# Enhanced connection settings for better concurrency handling
connect_args = {
    "check_same_thread": False,
    "timeout": 60,  # Wait up to 60 seconds for locks (increased from 30)
    "isolation_level": None,  # Use autocommit mode for lower lock contention
}
engine = create_engine(
    sqlite_url,
    echo=True,
    connect_args=connect_args,
    pool_size=5,  # Limit pool size to reduce lock contention
    max_overflow=10,  # Allow some overflow
    pool_pre_ping=True,  # Test connections before using
    pool_recycle=3600,   # Recycle connections hourly
)


def create_db_and_tables():
    SQLModel.metadata.create_all(engine)

    # Enable WAL mode for SQLite for better concurrent access
    if "sqlite" in sqlite_url:
        with engine.connect() as conn:
            conn.exec_driver_sql("PRAGMA journal_mode=WAL;")
            conn.exec_driver_sql("PRAGMA synchronous=NORMAL;")
            conn.commit()


def get_session():
    with Session(engine) as session:
        yield session
