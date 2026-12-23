# Frontend (Next.js)

A Next.js 14 frontend for the VPS microservices platform with Authentik authentication.

## Features

- Modern, elegant UI with Tailwind CSS
- CV page displaying personal information
- Blog with markdown posts
- Tools UI for running security scans
- OIDC authentication via Authentik
- Responsive design

## Getting Started

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your actual values:
```
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_AUTH_URL=https://auth.yourdomain.com
NEXT_PUBLIC_APP_URL=https://yourdomain.com
NEXT_PUBLIC_AUTH_CLIENT_ID=your-authentik-client-id
```

3. Run development server:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Building for Production

```bash
npm run build
npm start
```

## Project Structure

```
app/
├── layout.tsx          # Root layout with navbar and footer
├── page.tsx            # Homepage
├── cv/
│   └── page.tsx        # CV page
├── blog/
│   ├── page.tsx        # Blog listing
│   └── [slug]/page.tsx # Individual blog post
└── tools/
    └── page.tsx        # Tools page

components/
├── navbar.tsx          # Navigation bar
├── footer.tsx          # Footer
└── ui/
    └── button.tsx      # Reusable button component

lib/
├── api.ts              # Axios client with auth
└── utils.ts            # Utility functions
```

## Authentication

Authentication is handled via Authentik OIDC. Users are redirected to Authentik for login.

## Styling

- Tailwind CSS for styling
- Dark mode by default
- Custom prose styles for markdown content

## Adding New Pages

1. Create a new folder in `app/`
2. Add `page.tsx` component
3. Update `navbar.tsx` to add a link

## Linting

```bash
npm run lint
npm run type-check
```