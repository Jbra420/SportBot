from sqlalchemy import select

from app.core.errors import DomainError
from app.db.models import RiskAssessment
from app.schemas.risk import RiskReport


def save_reports(sessions, reports: list[RiskReport]):
    """User-requested analyses are atomic, append-only and linked to their forecast."""
    with sessions.begin() as db:
        db.add_all(
            RiskAssessment(
                id=str(report.id),
                prediction_id=str(report.prediction_id) if report.prediction_id else None,
                method_version=report.risk_version,
                payload=report.model_dump(mode="json"),
                created_at=report.assessed_at,
            )
            for report in reports
        )


def get_report(sessions, identity, demo: bool) -> RiskReport:
    with sessions() as db:
        row = db.scalar(select(RiskAssessment).where(RiskAssessment.id == str(identity)))
        if row is None or row.payload["demo"] != demo:
            raise DomainError("Análisis no encontrado", 404)
        return RiskReport.model_validate(row.payload)
