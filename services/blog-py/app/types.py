from pydantic import BaseModel, HttpUrl
from typing import Optional, List
from datetime import datetime


class PostMetadata(BaseModel):
    """Blog post metadata from frontmatter"""
    title: str
    slug: str
    date: datetime
    tags: List[str] = []
    draft: bool = False
    description: Optional[str] = None
    author: str = "Fakhrur Razi"
    image: Optional[HttpUrl] = None
    reading_time: Optional[int] = None


class Post(BaseModel):
    """Blog post"""
    metadata: PostMetadata
    content: str
    html: Optional[str] = None


class PostSummary(BaseModel):
    """Blog post summary for list view"""
    title: str
    slug: str
    date: datetime
    tags: List[str] = []
    description: Optional[str] = None
    reading_time: Optional[int] = None


class PaginatedPosts(BaseModel):
    """Paginated list of posts"""
    posts: List[PostSummary]
    total: int
    page: int
    page_size: int
    total_pages: int


class ErrorResponse(BaseModel):
    """Standard error response"""
    error: str
    message: str
    error_code: str


class HealthResponse(BaseModel):
    """Health check response"""
    status: str
    service: str