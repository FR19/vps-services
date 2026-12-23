from typing import Optional
from fastapi import APIRouter, HTTPException, Query, Depends

from ..types import Post, PaginatedPosts, HealthResponse, ErrorResponse
from .loader import get_blog_loader
from ..auth.middleware import require_scope, get_optional_claims

router = APIRouter(prefix="/blog", tags=["blog"])


@router.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint (public)"""
    return HealthResponse(status="healthy", service="blog-service")


@router.get("/posts", response_model=PaginatedPosts)
async def list_posts(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Posts per page"),
    tag: Optional[str] = Query(None, description="Filter by tag"),
    include_draft: bool = Query(False, description="Include draft posts"),
    claims = Depends(get_optional_claims)
):
    """
    List blog posts
    - Public: Only published posts
    - Authenticated with write scope: Can include drafts
    """
    loader = get_blog_loader()

    # Only allow viewing drafts if user has write scope
    if include_draft and claims:
        from ..auth.middleware import validator
        if not validator.has_scope(claims, "blog:write"):
            include_draft = False

    result = loader.get_posts_paginated(page, page_size, include_draft, tag)
    return result


@router.get("/posts/{slug}", response_model=Post)
async def get_post(
    slug: str,
    claims = Depends(get_optional_claims)
):
    """Get a specific blog post by slug"""
    loader = get_blog_loader()
    post = loader.get_post_by_slug(slug)

    if not post:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "not_found",
                "message": f"Post '{slug}' not found",
                "error_code": "POST_NOT_FOUND"
            }
        )

    # Don't show draft posts to users without write scope
    if post.metadata.draft and claims:
        from ..auth.middleware import validator
        if not validator.has_scope(claims, "blog:write"):
            raise HTTPException(
                status_code=404,
                detail={
                    "error": "not_found",
                    "message": f"Post '{slug}' not found",
                    "error_code": "POST_NOT_FOUND"
                }
            )

    if post.metadata.draft and not claims:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "not_found",
                "message": f"Post '{slug}' not found",
                "error_code": "POST_NOT_FOUND"
            }
        )

    return post


@router.get("/tags")
async def list_tags(
    claims = Depends(get_optional_claims)
):
    """List all available tags"""
    loader = get_blog_loader()
    posts = loader.get_all_posts()

    tags: set = set()
    for post in posts:
        tags.update(post.metadata.tags)

    return {"tags": sorted(list(tags))}