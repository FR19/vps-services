"""Request handlers for your service.

Example handlers - customize for your service.
"""
from typing import Optional
from fastapi import HTTPException, Query, Depends, status

from .types import HealthResponse, SuccessResponse
from .models import CreateItemRequest, ItemResponse, PaginatedResponse
from .auth import JWTClaims, require_scope, get_optional_claims


async def health_check() -> HealthResponse:
    """Health check endpoint - always public"""
    from .config import settings
    return HealthResponse(
        status="healthy",
        service=settings.service_name,
        version=settings.version
    )


async def get_service_info() -> SuccessResponse:
    """Get service information - public endpoint"""
    from .config import settings
    return SuccessResponse(
        message=f"{settings.service_name} is running",
        data={
            "version": settings.version,
            "features": ["jwt-auth", "health-check"]
        }
    )


async def create_item(
    request: CreateItemRequest,
    claims: JWTClaims = Depends(require_scope("your-service:write"))
) -> ItemResponse:
    """
    Create a new item (example protected endpoint)
    Requires 'your-service:write' scope
    """
    # TODO: Implement your business logic here
    # For example: save to database

    # Mock response
    from datetime import datetime
    return ItemResponse(
        id=1,
        name=request.name,
        description=request.description,
        created_at=datetime.utcnow(),
        created_by=claims.sub
    )


async def get_item(
    item_id: int,
    claims: JWTClaims = Depends(require_scope("your-service:read"))
) -> ItemResponse:
    """
    Get an item by ID (example protected endpoint)
    Requires 'your-service:read' scope
    """
    # TODO: Implement your business logic here
    # For example: fetch from database by ID

    # Mock response - in real implementation, fetch from database
    return ItemResponse(
        id=item_id,
        name=f"Item {item_id}",
        description=f"Description for item {item_id}",
        created_at=datetime.utcnow(),
        created_by=claims.sub
    )


async def list_items(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    claims = Depends(get_optional_claims)
) -> PaginatedResponse:
    """
    List items with pagination (example endpoint)
    This endpoint is optional - can be public or protected
    """
    # TODO: Implement your business logic here
    # For example: fetch from database with pagination

    # Mock response
    from datetime import datetime
    from .config import settings
    total = 25  # Mock total
    total_pages = (total + page_size - 1) // page_size

    items = []
    for i in range(page_size):
        item_num = (page - 1) * page_size + i + 1
        if item_num > total:
            break
        items.append(ItemResponse(
            id=item_num,
            name=f"Item {item_num}",
            description=f"Description for item {item_num}",
            created_at=datetime.utcnow(),
            created_by=claims.sub if claims else "anonymous"
        ))

    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages
    )