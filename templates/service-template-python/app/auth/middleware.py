from typing import List, Optional
from fastapi import Request, HTTPException, Depends
from starlette.middleware.base import BaseHTTPMiddleware

from .jwt import JWTClaims, get_current_claims, validator


class AuthMiddleware(BaseHTTPMiddleware):
    """Authentication middleware for FastAPI"""

    def __init__(self, app, require_auth: bool = True, public_prefixes: Optional[List[str]] = None):
        super().__init__(app)
        self.require_auth = require_auth
        self.public_prefixes = public_prefixes or []

    async def dispatch(self, request: Request, call_next):
        # Check if path is public
        for prefix in self.public_prefixes:
            if request.url.path.startswith(prefix):
                return await call_next(request)

        authorization = request.headers.get("Authorization")

        if not authorization:
            if self.require_auth:
                raise HTTPException(
                    status_code=401,
                    detail={
                        "error": "invalid_token",
                        "message": "Missing Authorization header",
                        "error_code": "JWT_MISSING"
                    }
                )
        else:
            try:
                claims = get_current_claims(authorization)
                # Attach claims to request state
                request.state.claims = claims
            except Exception as e:
                error_code = "JWT_INVALID_SIGNATURE"
                if "expired" in str(e).lower():
                    error_code = "JWT_EXPIRED"
                raise HTTPException(
                    status_code=401,
                    detail={
                        "error": "invalid_token",
                        "message": str(e),
                        "error_code": error_code
                    }
                )

        return await call_next(request)


def require_scope(required_scope: str):
    """Dependency to require a specific scope"""
    def _require_scope(claims: JWTClaims = Depends(get_claims_from_request)):
        if not validator.has_scope(claims, required_scope):
            raise HTTPException(
                status_code=403,
                detail={
                    "error": "insufficient_scope",
                    "message": f"Missing required scope: {required_scope}",
                    "error_code": "INSUFFICIENT_SCOPE"
                }
            )
        return claims
    return _require_scope


def require_role(required_role: str):
    """Dependency to require a specific role"""
    def _require_role(claims: JWTClaims = Depends(get_claims_from_request)):
        if not validator.has_role(claims, required_role):
            raise HTTPException(
                status_code=403,
                detail={
                    "error": "forbidden",
                    "message": f"Missing required role: {required_role}",
                    "error_code": "FORBIDDEN"
                }
            )
        return claims
    return _require_role


async def get_claims_from_request(request: Request) -> JWTClaims:
    """Get claims from request state"""
    claims = getattr(request.state, "claims", None)
    if claims is None:
        raise HTTPException(
            status_code=401,
            detail={
                "error": "invalid_token",
                "message": "No claims found",
                "error_code": "JWT_MISSING"
            }
        )
    return claims


async def get_optional_claims(request: Request) -> Optional[JWTClaims]:
    """Get claims from request state (optional)"""
    return getattr(request.state, "claims", None)