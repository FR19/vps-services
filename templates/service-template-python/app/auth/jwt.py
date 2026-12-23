import time
from typing import Dict, List, Optional
import httpx
import jose.jwt as jwt
from jose.exceptions import JWTError, ExpiredSignatureError
from pydantic import BaseModel

from ..config import settings


class JWTClaims(BaseModel):
    """JWT claims model"""
    sub: str
    exp: int
    iat: int
    iss: str
    aud: List[str]
    name: Optional[str] = None
    email: Optional[str] = None
    scope: List[str] = []
    groups: List[str] = []
    roles: List[str] = []


class JWKSManager:
    """JWKS cache manager"""

    def __init__(self, jwks_url: str):
        self.jwks_url = jwks_url
        self.jwks_cache: Dict = {"keys": []}
        self.cache_time: float = 0
        self.cache_expiry: int = 300  # 5 minutes
        self.http_client = httpx.Client(timeout=10.0)

    def fetch_jwks(self) -> Dict:
        """Fetch JWKS from the issuer"""
        response = self.http_client.get(self.jwks_url)
        response.raise_for_status()
        return response.json()

    def get_jwks(self) -> Dict:
        """Get JWKS with caching"""
        current_time = time.time()
        if current_time - self.cache_time < self.cache_expiry and self.jwks_cache.get("keys"):
            return self.jwks_cache

        self.jwks_cache = self.fetch_jwks()
        self.cache_time = current_time
        return self.jwks_cache

    def get_key_by_kid(self, kid: str) -> Optional[Dict]:
        """Get a key by its kid"""
        jwks = self.get_jwks()
        for key in jwks.get("keys", []):
            if key.get("kid") == kid:
                return key
        return None


class JWTValidator:
    """JWT token validator"""

    def __init__(self):
        self.jwks_manager = JWKSManager(settings.jwt_jwks_url)

    def validate_token(self, token: str) -> JWTClaims:
        """Validate JWT token and return claims"""
        try:
            # Get header to find kid
            header = jwt.get_unverified_header(token)
            kid = header.get("kid")

            if kid:
                key = self.jwks_manager.get_key_by_kid(kid)
                if not key:
                    raise JWTError("Key not found in JWKS")

            # Decode and validate token
            payload = jwt.decode(
                token,
                key=self.jwks_manager.jwks_cache,
                algorithms=[settings.jwt_algorithm],
                audience=settings.jwt_audience,
                issuer=settings.jwt_issuer,
                options={
                    "verify_aud": True,
                    "verify_iss": True,
                }
            )

            # Convert audience from string/list to list
            aud = payload.get("aud", [])
            if isinstance(aud, str):
                aud = [aud]

            claims = JWTClaims(
                sub=payload.get("sub", ""),
                exp=payload.get("exp", 0),
                iat=payload.get("iat", 0),
                iss=payload.get("iss", ""),
                aud=aud,
                name=payload.get("name"),
                email=payload.get("email"),
                scope=payload.get("scope", "").split() if isinstance(payload.get("scope"), str) else payload.get("scope", []),
                groups=payload.get("groups", []),
                roles=payload.get("roles", [])
            )

            return claims

        except ExpiredSignatureError:
            raise JWTError("Token has expired")
        except JWTError as e:
            raise JWTError(f"Token validation failed: {str(e)}")

    def has_scope(self, claims: JWTClaims, required_scope: str) -> bool:
        """Check if claims has required scope"""
        return required_scope in claims.scope

    def has_role(self, claims: JWTClaims, required_role: str) -> bool:
        """Check if claims has required role"""
        return required_role in claims.roles

    def has_group(self, claims: JWTClaims, required_group: str) -> bool:
        """Check if claims has required group"""
        return required_group in claims.groups


# Global validator instance
validator = JWTValidator()


def get_current_claims(authorization: str) -> JWTClaims:
    """Extract and validate JWT claims from Authorization header"""
    if not authorization:
        raise JWTError("Missing Authorization header")

    if not authorization.startswith("Bearer "):
        raise JWTError("Invalid Authorization header format")

    token = authorization.split(" ")[1]
    return validator.validate_token(token)