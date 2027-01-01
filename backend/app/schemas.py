from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Literal, Optional
class Register(BaseModel):
    full_name:str=Field(min_length=2,max_length=140); institutional_id:str=Field(min_length=2,max_length=60)
    email:EmailStr; phone:str=Field(min_length=10,max_length=20); department:str
    role:str; academic_year:Optional[str]=None; designation:Optional[str]=None
    programme_track:Optional[str]="NVIDIA CoE DGX B200 Programme"
    area_of_interest:Optional[str]=None; technical_skills:Optional[str]=None
    password:str=Field(min_length=8)
class AdminCreate(BaseModel):
    full_name:str=Field(min_length=2,max_length=140)
    email:EmailStr
    phone:str=Field(min_length=10,max_length=20)
    password:str=Field(min_length=8,max_length=128)
class VerifyEmailIn(BaseModel):
    email:EmailStr
    code:str=Field(min_length=6,max_length=6)
class ResendCodeIn(BaseModel):
    email:EmailStr
class ApplicationReviewIn(BaseModel):
    status:str
    remarks:Optional[str]=""
class Login(BaseModel): email:EmailStr; password:str
class ChangePasswordIn(BaseModel):
    current_password:str=Field(min_length=1,max_length=128)
    new_password:str=Field(min_length=8,max_length=128)
class ForgotPasswordIn(BaseModel):
    email:EmailStr
class ResetPasswordIn(BaseModel):
    email:EmailStr
    code:str=Field(min_length=6,max_length=6)
    new_password:str=Field(min_length=8,max_length=128)
class ProfileUpdate(BaseModel):
    full_name:Optional[str]=None; phone:Optional[str]=None; department:Optional[str]=None
    area_of_interest:Optional[str]=None; technical_skills:Optional[str]=None

class ProjectIn(BaseModel):
    title:str; problem_statement:str; description:str; domain:str
    technologies:Optional[str]=None; team_members:Optional[str]=None; faculty_guide:Optional[str]=None
    github_url:Optional[str]=None; expected_completion:Optional[str]=None
class ActivityIn(BaseModel):
    title:str; description:Optional[str]=None; category:Optional[str]=None
    activity_date:Optional[str]=None; activity_time:Optional[str]=None; venue:Optional[str]=None
    organizer:Optional[str]=None; eligibility:Optional[str]=None; deadline:Optional[str]=None
    max_participants:Optional[int]=None
class GPUIn(BaseModel):
    project_name:str; purpose:str; gpu_requirement:str; workload:str
    duration:Optional[str]=None; faculty_guide:Optional[str]=None; remarks:Optional[str]=None
class AnnouncementIn(BaseModel): title:str; body:str; target_role:str="All"; is_published:bool=True
class MediaExternalIn(BaseModel):
    title:str=Field(min_length=2,max_length=180)
    description:Optional[str]=None
    media_type:str="video"
    category:str="Centre Showcase"
    external_url:str=Field(min_length=4,max_length=500)
    is_published:bool=True
class MediaUpdateIn(BaseModel):
    title:Optional[str]=None
    description:Optional[str]=None
    category:Optional[str]=None
    is_published:Optional[bool]=None
class MediaUploadSignIn(BaseModel):
    filename:str=Field(min_length=1,max_length=255)
    content_type:Optional[str]=Field(default=None,max_length=100)
    size:int=Field(gt=0,le=157286400)
class MediaUploadCompleteIn(BaseModel):
    title:str=Field(min_length=1,max_length=180)
    description:Optional[str]=None
    category:str=Field(default="Centre Video",max_length=80)
    storage_key:str=Field(min_length=1,max_length=255)
    size:int=Field(gt=0,le=157286400)
    is_published:bool=True

