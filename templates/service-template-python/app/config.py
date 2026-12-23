from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Service configuration
    service_name: str = "your-service"
    version: str = "1.0.0"
    port: int = 8080

    # JWT configuration
    jwt_issuer: str = "https://auth.localhost/application/o/vps-platform/"
    jwt_audience: str = "vps-your-service-api"
    jwt_jwks_url: str = "https://auth.localhost/application/o/vps-platform/jwks/"
    jwt_algorithm: str = "RS256"

    # Optional: Database configuration (uncomment if needed)
    # database_url: str = "postgresql://user:pass@localhost/dbname"

    # Logging
    log_level: str = "info"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()