"""Main application entry point for your service."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .auth.middleware import AuthMiddleware
from .router import router

# Create FastAPI app
app = FastAPI(
    title=settings.service_name,
    version=settings.version,
    description="Service template for VPS platform microservices",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS middleware - adjust origins for production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # TODO: Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Auth middleware with public paths
app.add_middleware(
    AuthMiddleware,
    require_auth=False,  # Set to True if you want auth required by default
    public_prefixes=["/health", "/info", "/your-service/health", "/your-service/info", "/docs", "/redoc"]
)

# Include router
app.include_router(router)

# Root endpoint
@app.get("/")
async def root():
    return {
        "service": settings.service_name,
        "version": settings.version,
        "status": "running",
        "docs": "/docs"
    }

# Run with: uvicorn app.main:app --reload