from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from .config import settings
from .database import get_db
from .models import User
pwd=CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2=OAuth2PasswordBearer(tokenUrl="/api/auth/login")
def hash_password(v): return pwd.hash(v)
def verify_password(v,h): return pwd.verify(v,h)
def create_token(user):
    exp=datetime.now(timezone.utc)+timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub":str(user.id),"role":user.role,"exp":exp},settings.SECRET_KEY,algorithm="HS256")
def current_user(token:str=Depends(oauth2), db:Session=Depends(get_db)):
    err=HTTPException(status_code=401,detail="Invalid or expired authentication token",headers={"WWW-Authenticate":"Bearer"})
    try: uid=int(jwt.decode(token,settings.SECRET_KEY,algorithms=["HS256"])["sub"])
    except Exception: raise err
    user=db.query(User).filter(User.id==uid,User.is_active==True,User.is_approved==True).first()
    if not user: raise err
    return user
def roles(*allowed):
    def guard(user:User=Depends(current_user)):
        if user.role not in allowed: raise HTTPException(403,"You do not have permission to perform this action")
        return user
    return guard
