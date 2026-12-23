"""Router definitions for your service.

Add your routes here.
"""
from fastapi import APIRouter
from typing import List

from .handlers import (
    health_check,
    get_service_info,
    create_item,
    get_item,
    list_items
)
from .types import HealthResponse, SuccessResponse
from .models import CreateItemRequest, ItemResponse, PaginatedResponse

# Create router for your service
router = APIRouter(prefix="/your-service", tags=["your-service"])

# PUBLIC ROUTES

# Health check (always public)
@router.get("/health", response_model=HealthResponse)
async def health():
    """Health check endpoint"""
    return await health_check()


# Service info (public)
@router.get("/info", response_model=SuccessResponse)
async def info():
    """Get service information"""
    return await get_service_info()


# PROTECTED ROUTES

# Create item (requires write scope)
@router.post("/items", response_model=ItemResponse)
async def create_item_endpoint(request: CreateItemRequest):
    """Create a new item"""
    return await create_item(request)


# Get item by ID (requires read scope)
@router.get("/items/{item_id}", response_model=ItemResponse)
async def get_item_endpoint(item_id: int):
    """Get a specific item"""
    return await get_item(item_id)


# List items with pagination (optional auth - can be public)
@router.get("/items", response_model=PaginatedResponse)
async def list_items_endpoint(
    page: int = 1,
    page_size: int = 10
):
    """List all items with pagination"""
    return await list_items(page, page_size)


# ADD YOUR CUSTOM ROUTES HERE

# Example of custom route:
# @router.get("/custom-endpoint")
# async def custom_endpoint():
#     """Your custom endpoint"""
#     return {"message": "Custom response"}


# Example of protected custom route:
# @router.get("/protected-endpoint")
# async def protected_endpoint(claims: JWTClaims = Depends(require_scope("your-service:read"))):
#     """Protected custom endpoint"""
#     return {"message": f"Protected data for {claims.sub}"}