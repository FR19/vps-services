from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Service configuration
    service_name: str = "blog-service"
    version: str = "1.0.0"
    port: int = 8080

    # Content directory
    content_dir: str = "/content/blog"

    # JWT configuration
    jwt_issuer: str = "https://auth.localhost/application/o/vps-platform/"
    jwt_audience: str = "vps-blog-api"
    jwt_jwks_url: str = "https://auth.localhost/application/o/vps-platform/jwks/"
    jwt_algorithm: str = "RS256"

    # Pagination
    default_page_size: int = 10
    max_page_size: int = 100

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()