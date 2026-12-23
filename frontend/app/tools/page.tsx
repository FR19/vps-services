'use client';

import Link from 'next/link';
import { Construction, ArrowLeft } from 'lucide-react';

export default function ToolsPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
      <Link
        href="/"
        className="inline-flex items-center space-x-2 text-gray-400 hover:text-white mb-8 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Home</span>
      </Link>

      <div className="text-center">
        <Construction className="h-20 w-20 text-yellow-500 mx-auto mb-6" />
        <h1 className="text-4xl font-bold mb-4">Tools Under Development</h1>
        <p className="text-xl text-gray-400 mb-8">
          Security tools and utilities are being developed. Check back soon!
        </p>

        <div className="bg-gray-900 border border-gray-800 rounded-lg p-8 max-w-2xl mx-auto">
          <h2 className="text-xl font-semibold mb-4">Planned Tools</h2>
          <ul className="text-gray-400 space-y-2">
            <li className="flex items-center space-x-2">
              <span className="text-blue-500">•</span>
              <span>Vulnerability Scanner</span>
            </li>
            <li className="flex items-center space-x-2">
              <span className="text-blue-500">•</span>
              <span>Subdomain Enumerator</span>
            </li>
            <li className="flex items-center space-x-2">
              <span className="text-blue-500">•</span>
              <span>Security Assessment Tools</span>
            </li>
          </ul>
        </div>

        <div className="mt-8">
          <Link href="/blog">
            <span className="text-blue-400 hover:text-blue-300 transition-colors">
              Visit the blog while you wait →
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}