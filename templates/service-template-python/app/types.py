from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Health check response"""
    status: str
    service: str
    version: str


class ErrorResponse(BaseModel):
    """Standard error response"""
    error: str
    message: str
    error_code: str


class SuccessResponse(BaseModel):
    """Standard success response"""
    message: str
    data: dict | None = None