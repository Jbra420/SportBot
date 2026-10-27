from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.db.models import Base


def make_database(url: str):
    sqlite = url.startswith("sqlite")
    engine = create_engine(
        url, connect_args={"check_same_thread": False} if sqlite else {}, pool_pre_ping=True
    )
    if sqlite:

        @event.listens_for(engine, "connect")
        def configure_sqlite(connection, _):
            connection.execute("PRAGMA foreign_keys=ON")
            connection.execute("PRAGMA busy_timeout=5000")

        Base.metadata.create_all(engine)
        with engine.begin() as conn:
            for table in ("prediction_runs", "prediction_results", "risk_assessments"):
                for action in ("UPDATE", "DELETE"):
                    conn.exec_driver_sql(
                        f"CREATE TRIGGER IF NOT EXISTS immutable_{table}_{action} "
                        f"BEFORE {action} ON {table} BEGIN "
                        "SELECT RAISE(ABORT, 'Published predictions are immutable'); END"
                    )
    # PostgreSQL schema is managed exclusively by the versioned Supabase migration.
    return engine, sessionmaker(engine, expire_on_commit=False)
