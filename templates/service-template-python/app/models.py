"""Data models for your service.

Example models - customize for your service.
"""
from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List


class Item(BaseModel):
    """Example item model"""
    id: int
    name: str
    description: Optional[str] = None
    created_at: datetime
    created_by: str


class CreateItemRequest(BaseModel):
    """Request model for creating an item"""
    name: str
    description: Optional[str] = None


class UpdateItemRequest(BaseModel):
    """Request model for updating an item"""
    name: Optional[str] = None
    description: Optional[str] = None


class ItemResponse(BaseModel):
    """Response model for an item"""
    id: int
    name: str
    description: Optional[str] = None
    created_at: datetime
    created_by: str


class PaginatedResponse(BaseModel):
    """Generic paginated response"""
    items: List[Item]
    total: int
    page: int
    page_size: int
    total_pages: int