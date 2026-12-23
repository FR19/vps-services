from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .auth.middleware import AuthMiddleware
from .blog.router import router as blog_router

# Create FastAPI app
app = FastAPI(
    title=settings.service_name,
    version=settings.version,
    description="Blog microservice with markdown support",
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Auth middleware with public endpoints
app.add_middleware(
    AuthMiddleware,
    require_auth=False,
    public_prefixes=["/health", "/blog/health", "/blog/posts", "/blog/tags"]
)

# Include routers
app.include_router(blog_router)

# Root endpoint
@app.get("/")
async def root():
    return {
        "service": settings.service_name,
        "version": settings.version,
        "docs": "/docs"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=settings.port,
        reload=True
    )