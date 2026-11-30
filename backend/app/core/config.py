from functools import lru_cache
from typing import Literal
from zoneinfo import ZoneInfo

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    app_env: Literal["development", "test", "production"] = "development"
    external_services_enabled: bool = False
    assistant_mode: Literal["local", "openai", "disabled"] = "local"
    local_chat_requests_per_hour: int = Field(default=120, ge=1, le=1000)
    api_football_key: SecretStr = SecretStr("")
    supabase_url: str = ""
    supabase_service_role_key: SecretStr = SecretStr("")
    database_url: str = "sqlite:///./sportbot.db"
    openai_api_key: SecretStr = SecretStr("")
    openai_model: str = ""
    frontend_origin: str = "http://localhost:3000"
    app_timezone: str = "America/Guayaquil"
    data_provider_mode: Literal["demo", "live"] = "live"
    football_league_id: int = Field(default=39, gt=0)
    football_season: int = Field(default=2024, ge=2000, le=2100)
    admin_token: SecretStr = SecretStr("")
    api_daily_budget: int = Field(default=80, gt=0)
    # football-data.org: separate, explicit opt-in. It is the only provider this flag
    # enables; EXTERNAL_SERVICES_ENABLED keeps governing API-Football and OpenAI.
    football_data_enabled: bool = False
    football_data_token: SecretStr = SecretStr("")
    football_data_daily_budget: int = Field(default=200, gt=0, le=10000)
    football_data_cache_hours: int = Field(default=6, ge=1, le=72)
    chat_requests_per_hour: int = Field(default=10, gt=0)
    chat_daily_token_budget: int = Field(default=100000, gt=0)
    chat_max_tool_calls: int = Field(default=6, ge=1, le=12)
    chat_max_output_tokens: int = Field(default=1200, ge=100, le=4000)

    @field_validator("app_timezone")
    @classmethod
    def valid_timezone(cls, value: str) -> str:
        ZoneInfo(value)
        return value

    @property
    def demo(self) -> bool:
        return self.data_provider_mode == "demo"


@lru_cache
def get_settings() -> Settings:
    return Settings()
