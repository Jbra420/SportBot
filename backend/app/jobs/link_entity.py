"""Operator-only local command for verified cross-provider identity links."""

import argparse
from uuid import UUID

from app.core.config import get_settings
from app.db.session import make_database
from app.repositories.store import Store


def main():
    parser = argparse.ArgumentParser(
        description="Vincular un ID externo a una identidad ya verificada"
    )
    parser.add_argument("provider")
    parser.add_argument("kind", choices=["team", "game", "competition"])
    parser.add_argument("external_id")
    parser.add_argument("entity_id", type=UUID)
    args = parser.parse_args()
    engine, sessions = make_database(get_settings().database_url)
    try:
        Store(sessions).bind_external_id(args.provider, args.kind, args.external_id, args.entity_id)
        print("Correspondencia guardada; no se han combinado ni sobrescrito entidades.")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
