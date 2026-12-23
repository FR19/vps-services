'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Calendar, Clock, ArrowLeft, Tag } from 'lucide-react';
import api from '@/lib/api';

interface PostData {
  metadata: {
    title: string;
    date: string;
    tags: string[];
    description?: string;
    author?: string;
    reading_time?: number;
  };
  html?: string;
}

export default function BlogPostPage() {
  const params = useParams();
  const slug = params.slug as string;
  const [post, setPost] = useState<PostData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get(`/blog/blog/posts/${slug}`)
      .then((response) => {
        setPost(response.data);
        setLoading(false);
      })
      .catch((err) => {
        setError('Post not found');
        setLoading(false);
        console.error('Error fetching post:', err);
      });
  }, [slug]);

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center">Loading post...</div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center text-red-500">{error}</div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
      <Link
        href="/blog"
        className="inline-flex items-center space-x-2 text-gray-400 hover:text-white mb-8 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Blog</span>
      </Link>

      <article>
        <header className="mb-8">
          <h1 className="text-4xl font-bold mb-4">{post.metadata.title}</h1>
          {post.metadata.description && (
            <p className="text-xl text-gray-400 mb-6">
              {post.metadata.description}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
            <div className="flex items-center space-x-1">
              <Calendar className="h-4 w-4" />
              <span>{formatDate(post.metadata.date)}</span>
            </div>
            {post.metadata.reading_time && (
              <div className="flex items-center space-x-1">
                <Clock className="h-4 w-4" />
                <span>{post.metadata.reading_time} min read</span>
              </div>
            )}
            {post.metadata.tags.length > 0 && (
              <div className="flex items-center space-x-1">
                <Tag className="h-4 w-4" />
                <div className="flex gap-2">
                  {post.metadata.tags.map((tag) => (
                    <span key={tag} className="text-blue-400">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>

        <div className="prose prose-invert max-w-none">
          {post.html ? (
            <div dangerouslySetInnerHTML={{ __html: post.html }} />
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                // Custom components for markdown rendering can be added here
              }}
            >
              {/* Content will be rendered from the HTML field if available */}
            </ReactMarkdown>
          )}
        </div>
      </article>
    </div>
  );
}