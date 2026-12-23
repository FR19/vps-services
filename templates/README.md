# VPS Platform Service Templates

This directory contains templates for creating new microservices that integrate with the VPS platform.

## Available Templates

### Python/FastAPI Service Template
Location: `service-template-python/`

Use this template to create new microservices with:
- FastAPI framework
- JWT authentication via Authentik
- Configuration management
- Health check endpoint
- OAuth2 scope-based authorization
- CORS support
- Logging and error handling
- Docker and Kubernetes ready
- CI/CD workflow template

## Quick Start

### Creating a New Service

1. **Copy the template:**
   ```bash
   cp -r templates/service-template-python services/your-new-service
   ```

2. **Rename and customize:**
   ```bash
   cd services/your-new-service

   # Update service name in:
   # - app/config.py (service_name)
   # - app/main.py (title and description)
   # - Dockerfile (image name)
   # - README.md (documentation)
   ```

3. **Add your business logic:**
   - Edit `app/models.py` - Define your data models
   - Edit `app/handlers.py` - Implement your handlers
   - Edit `app/router.py` - Define your routes
   - Update `app/config.py` - Add environment variables

4. **Update configuration:**
   - Edit `.env.example` with your default values
   - Update scopes in handlers (e.g., `your-service:read`, `your-service:write`)

5. **Create deployment manifest:**
   ```bash
   cp templates/service-template-python/deployment-template.yaml deploy/your-new-service/deployment.yaml
   # Update namespace, service name, image, etc.
   ```

6. **Add CI workflow:**
   ```bash
   cp templates/service-template-python/github-workflow-template.yml .github/workflows/build-your-new-service.yml
   # Update paths and service name
   ```

7. **Deploy:**
   ```bash
   # Build locally for testing
   docker build -t your-new-service:latest .
   docker run -p 8080:8080 your-new-service:latest

   # Or deploy to k3s
   kubectl apply -f deploy/your-new-service/deployment.yaml
   ```

## Template Features

### 1. Authentication
- JWT validation via Authentik JWKS
- Automatic token verification
- User/role/scope extraction
- Protected and public endpoints

### 2. Authorization
- Scope-based access control
- Role-based access control
- Group-based access control
- Easy guard functions: `require_scope()`, `require_role()`

### 3. Configuration
- Pydantic settings
- Environment variable support
- `.env` file support
- Type-safe configuration

### 4. API Features
- FastAPI automatic documentation (Swagger UI)
- Request/response validation with Pydantic
- Error handling with structured responses
- CORS support
- Health checks

### 5. Deployment Ready
- Dockerfile included
- Kubernetes deployment template
- Health check probes
- Resource limits
- Ingress configuration with TLS

### 6. CI/CD
- GitHub Actions workflow template
- Multi-architecture builds
- Image caching
- Automatic deployment updates

## Authorization Examples

### Public Endpoint
```python
@router.get("/public")
async def public_endpoint():
    return {"message": "Public data"}
```

### Protected Endpoint (requires scope)
```python
@router.get("/protected")
async def protected_endpoint(
    claims: JWTClaims = Depends(require_scope("your-service:read"))
):
    return {"message": f"Data for {claims.sub}"}
```

### Optional Authentication
```python
@router.get("/optional-auth")
async def optional_endpoint(
    claims: Optional[JWTClaims] = Depends(get_optional_claims)
):
    if claims:
        return {"message": f"Authenticated as {claims.sub}"}
    return {"message": "Anonymous access"}
```

## Common Patterns

### Pagination
```python
@router.get("/items")
async def list_items(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100)
):
    # Implement pagination logic
    return PaginatedResponse(...)
```

### Database Integration (Optional)
```python
# In config.py
database_url: str = "postgresql://..."

# In handlers.py
async def get_items(db_pool: Pool = Depends(get_db_pool)):
    async with db_pool.acquire() as conn:
        rows = await conn.fetch("SELECT * FROM items")
        return rows
```

### Error Handling
```python
try:
    # Your logic
    data = await some_operation()
    return SuccessResponse(message="Success", data=data)
except CustomError as e:
    raise HTTPException(
        status_code=400,
        detail={"error": e.code, "message": str(e)}
    )
```

## Testing Your Service

### Local Development
```bash
# Install dependencies
pip install -r requirements.txt

# Run with auto-reload
uvicorn app.main:app --host 0.0.0.0 --port 8080 --reload

# Access API docs
open http://localhost:8080/docs
```

### Health Check
```bash
curl http://localhost:8080/your-service/health
```

### Protected Endpoint (requires valid JWT)
```bash
# Get token from Authentik
TOKEN="your-jwt-token"

curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:8080/your-service/items
```

## Deployment Checklist

Before deploying your new service:

- [ ] Update service name in `config.py`
- [ ] Define all data models in `models.py`
- [ ] Implement all handlers in `handlers.py`
- [ ] Add all routes in `router.py`
- [ ] Update scopes in Authentik
- [ ] Test all endpoints locally
- [ ] Add health check probes
- [ ] Set appropriate resource limits
- [ ] Configure namespace in deployment
- [ ] Add ingress configuration
- [ ] Create CI workflow
- [ ] Update documentation
- [ ] Add monitoring/logging if needed

## Example Services for Reference

- **Blog Service**: `services/blog-go/` - Markdown posts from git-sync, scheduling, password-protected posts (Go)
- **CV Service**: `services/cv-go/` - Simple data serving (Go)

## Best Practices

1. **Always include health check endpoint**
2. **Use scopes for fine-grained access control**
3. **Validate all inputs with Pydantic**
4. **Return structured error responses**
5. **Log important operations**
6. **Add resource limits to pods**
7. **Use read-only replicas for read-heavy services**
8. **Implement graceful shutdown**
9. **Add caching for frequently accessed data**
10. **Document all public endpoints**

## Support

For help or questions:
- Check existing service implementations
- Reference FastAPI documentation: https://fastapi.tiangolo.com
- Check deployment guide: `docs/deployment.md`
- Check architecture docs: `docs/architecture.md`