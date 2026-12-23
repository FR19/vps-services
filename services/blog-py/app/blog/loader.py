import os
import re
import time
from pathlib import Path
from typing import List, Optional
import markdown
import yaml
import frontmatter

from ..types import Post, PostMetadata, PostSummary


class BlogLoader:
    """Load and parse blog posts from markdown files"""

    def __init__(self, content_dir: str):
        self.content_dir = Path(content_dir)
        self.cache: dict = {}
        self.cache_time: float = 0
        self.cache_expiry: int = 60  # 1 minute cache

    def get_all_posts(self, include_draft: bool = False) -> List[Post]:
        """Get all blog posts"""
        posts = []

        if not self.content_dir.exists():
            return posts

        for md_file in self.content_dir.glob("*.md"):
            try:
                post = self.load_post(md_file.name)
                if post and (include_draft or not post.metadata.draft):
                    posts.append(post)
            except Exception as e:
                print(f"Error loading post {md_file}: {e}")
                continue

        # Sort by date descending
        posts.sort(key=lambda p: p.metadata.date, reverse=True)
        return posts

    def get_post_by_slug(self, slug: str) -> Optional[Post]:
        """Get a specific post by slug"""
        filename = f"{slug}.md"
        return self.load_post(filename)

    def load_post(self, filename: str) -> Optional[Post]:
        """Load a single post from file"""
        file_path = self.content_dir / filename

        if not file_path.exists():
            return None

        # Read file with frontmatter
        post = frontmatter.load(file_path)

        # Parse metadata
        metadata = PostMetadata(
            title=post.metadata.get("title", file_path.stem),
            slug=post.metadata.get("slug", file_path.stem),
            date=post.metadata.get("date", ""),
            tags=post.metadata.get("tags", []),
            draft=post.metadata.get("draft", False),
            description=post.metadata.get("description"),
            author=post.metadata.get("author", "Fakhrur Razi"),
            image=post.metadata.get("image"),
            reading_time=post.metadata.get("reading_time")
        )

        # Convert markdown to HTML
        html_content = markdown.markdown(
            post.content,
            extensions=['extra', 'codehilite', 'toc', 'tables']
        )

        # Calculate reading time if not provided
        if metadata.reading_time is None:
            metadata.reading_time = self.calculate_reading_time(post.content)

        return Post(
            metadata=metadata,
            content=post.content,
            html=html_content
        )

    def get_posts_paginated(
        self,
        page: int = 1,
        page_size: int = 10,
        include_draft: bool = False,
        tag: Optional[str] = None
    ) -> dict:
        """Get paginated posts"""
        posts = self.get_all_posts(include_draft)

        # Filter by tag if specified
        if tag:
            posts = [p for p in posts if tag in p.metadata.tags]

        total = len(posts)
        total_pages = (total + page_size - 1) // page_size

        start = (page - 1) * page_size
        end = start + page_size
        paginated_posts = posts[start:end]

        summaries = [
            PostSummary(
                title=p.metadata.title,
                slug=p.metadata.slug,
                date=p.metadata.date,
                tags=p.metadata.tags,
                description=p.metadata.description,
                reading_time=p.metadata.reading_time
            )
            for p in paginated_posts
        ]

        return {
            "posts": summaries,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": total_pages
        }

    def calculate_reading_time(self, content: str) -> int:
        """Calculate estimated reading time in minutes"""
        # Average reading speed: 200 words per minute
        words = len(re.findall(r'\w+', content))
        return max(1, words // 200)


# Global loader instance
blog_loader: Optional[BlogLoader] = None


def get_blog_loader() -> BlogLoader:
    """Get global blog loader instance"""
    global blog_loader
    if blog_loader is None:
        from .config import settings
        blog_loader = BlogLoader(settings.content_dir)
    return blog_loader