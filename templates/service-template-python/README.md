# Service Template (Python/FastAPI)

Use this template to create new microservices that integrate with the VPS platform.

## Features Included

- FastAPI framework
- JWT authentication via Authentik
- Configuration management with Pydantic
- Health check endpoint
- CORS support
- Rate limiting ready
- Logging with structured output
- Error handling
- Docker support
- Kubernetes deployment ready

## Quick Start

### 1. Copy the template

```bash
cp -r templates/service-template-python services/your-new-service
cd services/your-new-service
```

### 2. Customize

Edit these files:
- `app/config.py` - Update service name and default config
- `app/main.py` - Update service info
- `app/router.py` - Add your endpoints
- `Dockerfile` - Update service name
- `README.md` - Update documentation

### 3. Add your business logic

- Add models in `app/models.py`
- Implement handlers in `app/handlers.py`
- Register routes in `app/router.py`

### 4. Deploy

```bash
# Build image
docker build -t your-service:latest .

# Update deployment manifest
# Edit deploy/your-service/deployment.yaml and update image name

# Apply to k3s
kubectl apply -f deploy/your-service/deployment.yaml
```

## Template Structure

```
.
├── app/
│   ├── __init__.py
│   ├── main.py           # Application entry point
│   ├── config.py         # Configuration management
│   ├── router.py         # Route definitions
│   ├── auth/             # Authentication modules
│   │   ├── __init__.py
│   │   ├── jwt.py        # JWT validation
│   │   └── middleware.py # Auth middleware
│   ├── models.py         # Data models
│   └── handlers.py       # Request handlers
├── Dockerfile
├── requirements.txt
├── pyproject.toml        # Optional: modern Python packaging
└── README.md
```

## Authentication Pattern

All services use JWT authentication via Authentik. The template includes:

```python
from app.auth.middleware import require_scope

@router.get("/protected")
async def protected_endpoint(
    claims: JWTClaims = Depends(require_scope("your-service:read"))
):
    return {"message": "Protected data", "user": claims.sub}
```

## Environment Variables

Required:
- `JWT_ISSUER` - Authentik issuer URL
- `JWT_AUDIENCE` - Your service's audience
- `JWT_JWKS_URL` - JWKS endpoint
- `PORT` - Service port (default: 8080)

Optional:
- `LOG_LEVEL` - Logging level (default: info)
- `DATABASE_URL` - For database connections

## Best Practices

1. **Authorization**: Use `require_scope()` for protected endpoints
2. **Error Handling**: Return structured errors with proper status codes
3. **Logging**: Use structured logging with context
4. **Health Checks**: Always implement `/health` endpoint
5. **Documentation**: Keep endpoints documented with FastAPI docstrings
6. **Validation**: Use Pydantic for request/response validation
7. **Database**: Use connection pooling and context managers
8. **Caching**: Consider caching frequently accessed data

## Example Service

See `services/blog-py` for a complete example that includes:
- File content loading
- Paginated responses
- Tag filtering
- Draft protection

## Kubernetes Deployment Template

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: your-service
  namespace: your-namespace
spec:
  replicas: 1
  selector:
    matchLabels:
      app: your-service
  template:
    metadata:
      labels:
        app: your-service
    spec:
      containers:
      - name: your-service
        image: ghcr.io/your-org/your-service:latest
        ports:
        - containerPort: 8080
        env:
        - name: JWT_ISSUER
          valueFrom:
            configMapKeyRef:
              name: app-config
              key: jwt-issuer
        # ... more env vars
        resources:
          requests:
            memory: 128Mi
            cpu: 100m
          limits:
            memory: 256Mi
            cpu: 250m
```

## CI/CD Template

```yaml
name: Build Your Service

on:
  push:
    branches: [ main ]
    paths:
      - 'services/your-service/**'

jobs:
  build-and-push:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.11'
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v5
        with:
          context: ./services/your-service
          push: true
          tags: ghcr.io/your-org/your-service:latest
```

## Next Steps

1. Choose a name for your service
2. Copy this template
3. Implement your business logic
4. Add tests
5. Update documentation
6. Create deployment manifest
6. Add CI workflow
7. Deploy to k3s