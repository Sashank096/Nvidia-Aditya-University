import csv,io,json,re
from fastapi import APIRouter,Depends,UploadFile,File,Form,HTTPException
from openpyxl import load_workbook
from sqlalchemy import Column,Integer,String,Text,DateTime,func
from sqlalchemy.orm import Session
from ..database import Base,get_db
from ..security import roles
router=APIRouter(dependencies=[Depends(roles("Admin"))])
class Registrant(Base):
    __tablename__="registrants"
    id=Column(Integer,primary_key=True);category=Column(String(10),index=True)
    email=Column(String(180),unique=True);institutional_id=Column(String(60),unique=True)
    full_name=Column(String(140));department=Column(String(100));details=Column(Text)
    source=Column(String(255));created_at=Column(DateTime,server_default=func.now())
class ImportLog(Base):
    __tablename__="import_history"
    id=Column(Integer,primary_key=True);filename=Column(String(255));imported=Column(Integer)
    duplicates=Column(Integer);invalid=Column(Integer);errors=Column(Text);created_at=Column(DateTime,server_default=func.now())
ALIASES={"full_name":["fullname","name"],"email":["email","emailaddress","emailid"],
 "institutional_id":["rollnumber","rollno","facultyid","employeeid","registrationid","institutionalid"],
 "department":["department","branch"],"category":["category","role","usercategory","youare"]}
norm=lambda s:re.sub("[^a-z]","",str(s or "").lower())
def read(name,data):
    try:
        if name.lower().endswith(".csv"): return list(csv.reader(io.StringIO(data.decode("utf-8-sig"))))
        if name.lower().endswith(".xlsx"): return list(load_workbook(io.BytesIO(data),read_only=True,data_only=True).active.values)
    except Exception: raise HTTPException(400,"Could not read the file")
    raise HTTPException(400,"Upload a .csv or .xlsx file")
@router.post("/import")
def import_file(file:UploadFile=File(...),default_category:str=Form(""),commit:bool=Form(False),db:Session=Depends(get_db)):
    data=file.file.read(5_000_001)
    if len(data)>5_000_000: raise HTTPException(413,"File is larger than 5 MB")
    rows=read(file.filename,data)
    if not rows: raise HTTPException(400,"File is empty")
    head=[norm(h) for h in rows[0]]
    cols={k:next((head.index(a) for a in v if a in head),None) for k,v in ALIASES.items()}
    if cols["full_name"] is None or cols["email"] is None: raise HTTPException(400,"Name and Email columns are required")
    emails={x for x, in db.query(Registrant.email)};ids={x for x, in db.query(Registrant.institutional_id)}
    good,errors,dups=[],[],0
    for n,r in enumerate(rows[1:],2):
        if not any(r): continue
        v={k:str(r[i] if i is not None and i<len(r) and r[i] is not None else "").strip() for k,i in cols.items()}
        v["email"]=v["email"].lower();v["institutional_id"]=v["institutional_id"].upper() or None
        v["category"]=(v["category"] or default_category).title()
        bad=None
        if not v["full_name"] or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",v["email"]): bad="Missing name or invalid email"
        elif v["category"] not in ("Student","Faculty"): bad="Category must be Student or Faculty"
        elif v["email"] in emails or (v["institutional_id"] and v["institutional_id"] in ids): bad="Duplicate";dups+=1
        if bad: errors.append({"row":n,"email":v["email"],"error":bad});continue
        emails.add(v["email"]);ids.add(v["institutional_id"])
        v["details"]=json.dumps({str(h):str(c) for h,c in zip(rows[0],r) if c is not None})
        good.append(v)
    if commit:
        db.add_all([Registrant(**v,source=file.filename) for v in good])
        db.add(ImportLog(filename=file.filename,imported=len(good),duplicates=dups,invalid=len(errors)-dups,errors=json.dumps(errors)));db.commit()
    return {"committed":commit,"valid":len(good),"duplicates":dups,"invalid":len(errors)-dups,"preview":good[:20],"errors":errors}
def out(x): return {c.name:getattr(x,c.name) for c in x.__table__.columns}
@router.get("")
def listing(db:Session=Depends(get_db)):
    return {"records":[out(x) for x in db.query(Registrant).order_by(Registrant.id.desc())],"history":[out(x) for x in db.query(ImportLog).order_by(ImportLog.id.desc())]}

@router.delete("/category/{category}")
def delete_category(category:str,db:Session=Depends(get_db)):
    if category not in ("Student","Faculty"):
        raise HTTPException(400,"Category must be Student or Faculty")
    deleted=db.query(Registrant).filter(Registrant.category==category).delete(synchronize_session=False)
    db.commit()
    return {"category":category,"deleted":deleted}
