from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Depends
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import pandas as pd
import io
from collections import defaultdict

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Hardcoded admin credentials
ADMIN_USERNAME = "admin"
ADMIN_PASSWORD = "admin"

# Define Models
class AdminLogin(BaseModel):
    username: str
    password: str

class StudentLogin(BaseModel):
    usn: str
    email: str

class Student(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    usn: str
    email: str
    branch: str
    year: str
    batch_id: str
    uploaded_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ExamConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    exam_date: str
    session: str  # morning or afternoon
    block: str
    room_from: int
    room_to: int
    room_except: List[int] = []
    benches_per_room: int
    years: List[str]
    subjects: Dict[str, str]  # {"2022": "AI", "2023": "TOC"}
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SeatAllocation(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    exam_config_id: str
    exam_date: str
    session: str
    student_usn: str
    student_name: str
    student_year: str
    subject: str
    block: str
    room_number: int
    bench_number: int
    column: str  # Left column, Center column, Right column
    side: str  # Left side, Middle, Right side
    allocated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AllocationResponse(BaseModel):
    message: str
    total_students: int
    allocated_count: int

# Admin Login
@api_router.post("/admin/login")
async def admin_login(credentials: AdminLogin):
    if credentials.username == ADMIN_USERNAME and credentials.password == ADMIN_PASSWORD:
        return {"success": True, "message": "Login successful", "role": "admin"}
    raise HTTPException(status_code=401, detail="Invalid credentials")

# Student Login
@api_router.post("/student/login")
async def student_login(credentials: StudentLogin):
    student = await db.students.find_one({"usn": credentials.usn, "email": credentials.email}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    return {"success": True, "message": "Login successful", "student": student}

# Upload Dataset with batch_id
@api_router.post("/admin/upload-dataset")
async def upload_dataset(file: UploadFile = File(...)):
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Only Excel files are allowed")
    
    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents))
        
        # Validate required columns
        required_columns = ['name', 'usn', 'email', 'branch', 'year']
        df.columns = df.columns.str.lower().str.strip()
        
        if not all(col in df.columns for col in required_columns):
            raise HTTPException(status_code=400, detail=f"Excel must contain columns: {', '.join(required_columns)}")
        
        # Generate batch ID
        batch_id = str(uuid.uuid4())
        year = str(df['year'].iloc[0]).strip() if len(df) > 0 else "unknown"
        
        # Prepare students data
        students = []
        for _, row in df.iterrows():
            student = {
                "id": str(uuid.uuid4()),
                "name": str(row['name']).strip(),
                "usn": str(row['usn']).strip().upper(),
                "email": str(row['email']).strip(),
                "branch": str(row['branch']).strip(),
                "year": str(row['year']).strip(),
                "batch_id": batch_id,
                "uploaded_at": datetime.now(timezone.utc).isoformat()
            }
            students.append(student)
        
        # Insert into database
        if students:
            await db.students.insert_many(students)
        
        return {
            "success": True, 
            "message": f"Uploaded {len(students)} students successfully", 
            "count": len(students),
            "batch_id": batch_id,
            "year": year
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")

# Get all batches
@api_router.get("/admin/batches")
async def get_batches():
    students = await db.students.find({}, {"_id": 0}).to_list(10000)
    
    # Group by batch_id
    batches = {}
    for student in students:
        batch_id = student.get('batch_id', 'unknown')
        if batch_id not in batches:
            batches[batch_id] = {
                "batch_id": batch_id,
                "year": student.get('year', 'unknown'),
                "count": 0,
                "uploaded_at": student.get('uploaded_at', ''),
                "students": []
            }
        batches[batch_id]["count"] += 1
        batches[batch_id]["students"].append(student)
    
    return {"batches": list(batches.values()), "total_students": len(students)}

# Delete specific batch
@api_router.delete("/admin/batches/{batch_id}")
async def delete_batch(batch_id: str):
    result = await db.students.delete_many({"batch_id": batch_id})
    return {"success": True, "message": f"Deleted {result.deleted_count} students from batch"}

# Delete all students dataset
@api_router.delete("/admin/students")
async def delete_students():
    result = await db.students.delete_many({})
    return {"success": True, "message": f"Deleted {result.deleted_count} students"}

# Seat Allocation Algorithm - FIXED
def allocate_seats(students: List[Dict], config: Dict) -> List[Dict]:
    allocations = []
    
    # Get rooms list
    rooms = [r for r in range(config['room_from'], config['room_to'] + 1) 
             if r not in config['room_except']]
    
    # Calculate benches per column (total benches / 3 columns)
    benches_per_room = config['benches_per_room']
    benches_per_column = benches_per_room // 3
    
    # Group students by year
    students_by_year = defaultdict(list)
    for student in students:
        if student['year'] in config['years']:
            students_by_year[student['year']].append(student)
    
    # Sort students within each year by USN
    for year in students_by_year:
        students_by_year[year].sort(key=lambda x: x['usn'])
    
    columns = ['Left column', 'Center column', 'Right column']
    
    # If only 1 year, allocate only left and right (skip middle)
    if len(config['years']) == 1:
        year = config['years'][0]
        year_students = students_by_year[year]
        subject = config['subjects'].get(year, 'N/A')
        
        student_idx = 0
        for room in rooms:
            for col in columns:
                for bench in range(1, benches_per_column + 1):
                    # Left side
                    if student_idx < len(year_students):
                        student = year_students[student_idx]
                        allocations.append({
                            "id": str(uuid.uuid4()),
                            "exam_config_id": config['id'],
                            "exam_date": config['exam_date'],
                            "session": config['session'],
                            "student_usn": student['usn'],
                            "student_name": student['name'],
                            "student_year": student['year'],
                            "subject": subject,
                            "block": config['block'],
                            "room_number": room,
                            "bench_number": bench,
                            "column": col,
                            "side": "Left side",
                            "allocated_at": datetime.now(timezone.utc).isoformat()
                        })
                        student_idx += 1
                    
                    # Right side
                    if student_idx < len(year_students):
                        student = year_students[student_idx]
                        allocations.append({
                            "id": str(uuid.uuid4()),
                            "exam_config_id": config['id'],
                            "exam_date": config['exam_date'],
                            "session": config['session'],
                            "student_usn": student['usn'],
                            "student_name": student['name'],
                            "student_year": student['year'],
                            "subject": subject,
                            "block": config['block'],
                            "room_number": room,
                            "bench_number": bench,
                            "column": col,
                            "side": "Right side",
                            "allocated_at": datetime.now(timezone.utc).isoformat()
                        })
                        student_idx += 1
    
    # If 2 years, allocate with alternating room pattern
    elif len(config['years']) == 2:
        year1, year2 = config['years'][0], config['years'][1]
        year1_students = students_by_year[year1]
        year2_students = students_by_year[year2]
        subject1 = config['subjects'].get(year1, 'N/A')
        subject2 = config['subjects'].get(year2, 'N/A')
        
        year1_idx = 0
        year2_idx = 0
        
        for room_idx, room in enumerate(rooms):
            # Alternate pattern every room
            if room_idx % 2 == 0:
                # Even rooms: year1 middle, year2 left/right
                for col in columns:
                    for bench in range(1, benches_per_column + 1):
                        # Year2 - Left side
                        if year2_idx < len(year2_students):
                            student = year2_students[year2_idx]
                            allocations.append({
                                "id": str(uuid.uuid4()),
                                "exam_config_id": config['id'],
                                "exam_date": config['exam_date'],
                                "session": config['session'],
                                "student_usn": student['usn'],
                                "student_name": student['name'],
                                "student_year": student['year'],
                                "subject": subject2,
                                "block": config['block'],
                                "room_number": room,
                                "bench_number": bench,
                                "column": col,
                                "side": "Left side",
                                "allocated_at": datetime.now(timezone.utc).isoformat()
                            })
                            year2_idx += 1
                        
                        # Year1 - Middle
                        if year1_idx < len(year1_students):
                            student = year1_students[year1_idx]
                            allocations.append({
                                "id": str(uuid.uuid4()),
                                "exam_config_id": config['id'],
                                "exam_date": config['exam_date'],
                                "session": config['session'],
                                "student_usn": student['usn'],
                                "student_name": student['name'],
                                "student_year": student['year'],
                                "subject": subject1,
                                "block": config['block'],
                                "room_number": room,
                                "bench_number": bench,
                                "column": col,
                                "side": "Middle",
                                "allocated_at": datetime.now(timezone.utc).isoformat()
                            })
                            year1_idx += 1
                        
                        # Year2 - Right side
                        if year2_idx < len(year2_students):
                            student = year2_students[year2_idx]
                            allocations.append({
                                "id": str(uuid.uuid4()),
                                "exam_config_id": config['id'],
                                "exam_date": config['exam_date'],
                                "session": config['session'],
                                "student_usn": student['usn'],
                                "student_name": student['name'],
                                "student_year": student['year'],
                                "subject": subject2,
                                "block": config['block'],
                                "room_number": room,
                                "bench_number": bench,
                                "column": col,
                                "side": "Right side",
                                "allocated_at": datetime.now(timezone.utc).isoformat()
                            })
                            year2_idx += 1
            else:
                # Odd rooms: year1 left/right, year2 middle
                for col in columns:
                    for bench in range(1, benches_per_column + 1):
                        # Year1 - Left side
                        if year1_idx < len(year1_students):
                            student = year1_students[year1_idx]
                            allocations.append({
                                "id": str(uuid.uuid4()),
                                "exam_config_id": config['id'],
                                "exam_date": config['exam_date'],
                                "session": config['session'],
                                "student_usn": student['usn'],
                                "student_name": student['name'],
                                "student_year": student['year'],
                                "subject": subject1,
                                "block": config['block'],
                                "room_number": room,
                                "bench_number": bench,
                                "column": col,
                                "side": "Left side",
                                "allocated_at": datetime.now(timezone.utc).isoformat()
                            })
                            year1_idx += 1
                        
                        # Year2 - Middle
                        if year2_idx < len(year2_students):
                            student = year2_students[year2_idx]
                            allocations.append({
                                "id": str(uuid.uuid4()),
                                "exam_config_id": config['id'],
                                "exam_date": config['exam_date'],
                                "session": config['session'],
                                "student_usn": student['usn'],
                                "student_name": student['name'],
                                "student_year": student['year'],
                                "subject": subject2,
                                "block": config['block'],
                                "room_number": room,
                                "bench_number": bench,
                                "column": col,
                                "side": "Middle",
                                "allocated_at": datetime.now(timezone.utc).isoformat()
                            })
                            year2_idx += 1
                        
                        # Year1 - Right side
                        if year1_idx < len(year1_students):
                            student = year1_students[year1_idx]
                            allocations.append({
                                "id": str(uuid.uuid4()),
                                "exam_config_id": config['id'],
                                "exam_date": config['exam_date'],
                                "session": config['session'],
                                "student_usn": student['usn'],
                                "student_name": student['name'],
                                "student_year": student['year'],
                                "subject": subject1,
                                "block": config['block'],
                                "room_number": room,
                                "bench_number": bench,
                                "column": col,
                                "side": "Right side",
                                "allocated_at": datetime.now(timezone.utc).isoformat()
                            })
                            year1_idx += 1
    
    return allocations

# Create Exam and Allocate Seats
@api_router.post("/admin/allocate-seats")
async def create_exam_allocation(config: ExamConfig):
    # Save exam config
    config_dict = config.model_dump()
    config_dict['created_at'] = config_dict['created_at'].isoformat()
    await db.exam_configs.insert_one(config_dict)
    
    # Get students for the specified years
    students = await db.students.find({"year": {"$in": config.years}}, {"_id": 0}).to_list(10000)
    
    if not students:
        raise HTTPException(status_code=404, detail="No students found for specified years")
    
    # Allocate seats
    allocations = allocate_seats(students, config_dict)
    
    # Save allocations
    if allocations:
        await db.allocations.insert_many(allocations)
    
    return {
        "success": True,
        "message": "Seats allocated successfully",
        "total_students": len(students),
        "allocated_count": len(allocations)
    }

# Get student allocation
@api_router.get("/student/allocation/{usn}")
async def get_student_allocation(usn: str):
    allocation = await db.allocations.find_one({"student_usn": usn.upper()}, {"_id": 0})
    if not allocation:
        raise HTTPException(status_code=404, detail="No seat allocation found for this USN")
    return allocation

# Get all allocations (for admin)
@api_router.get("/admin/allocations")
async def get_all_allocations():
    allocations = await db.allocations.find({}, {"_id": 0}).to_list(10000)
    
    # Group by date and session
    grouped = defaultdict(lambda: defaultdict(list))
    for alloc in allocations:
        grouped[alloc['exam_date']][alloc['session']].append(alloc)
    
    return {"allocations": dict(grouped), "total": len(allocations)}

# Delete allocations by date and session
@api_router.delete("/admin/allocations/{exam_date}/{session}")
async def delete_allocations(exam_date: str, session: str):
    result = await db.allocations.delete_many({"exam_date": exam_date, "session": session})
    await db.exam_configs.delete_many({"exam_date": exam_date, "session": session})
    return {"success": True, "message": f"Deleted {result.deleted_count} allocations"}

# Delete all allocations
@api_router.delete("/admin/allocations")
async def delete_all_allocations():
    result1 = await db.allocations.delete_many({})
    result2 = await db.exam_configs.delete_many({})
    return {"success": True, "message": f"Deleted {result1.deleted_count} allocations and {result2.deleted_count} exam configs"}

# Get classroom layout for a specific allocation
@api_router.get("/student/classroom-layout/{usn}")
async def get_classroom_layout(usn: str):
    # Get student's allocation
    student_alloc = await db.allocations.find_one({"student_usn": usn.upper()}, {"_id": 0})
    if not student_alloc:
        raise HTTPException(status_code=404, detail="No seat allocation found")
    
    # Get all allocations for the same room
    room_allocations = await db.allocations.find({
        "block": student_alloc['block'],
        "room_number": student_alloc['room_number'],
        "exam_date": student_alloc['exam_date'],
        "session": student_alloc['session']
    }, {"_id": 0}).to_list(1000)
    
    # Get exam config to know benches per room
    exam_config = await db.exam_configs.find_one({
        "exam_date": student_alloc['exam_date'],
        "session": student_alloc['session']
    }, {"_id": 0})
    
    benches_per_room = exam_config['benches_per_room'] if exam_config else 0
    benches_per_column = benches_per_room // 3
    
    return {
        "student_allocation": student_alloc,
        "room_allocations": room_allocations,
        "benches_per_column": benches_per_column
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_db_client():
    try:
        # Test connection
        await db.command("ping")
        print("✅ Connected to MongoDB successfully!")
    except Exception as e:
        print(f"❌ Failed to connect to MongoDB: {e}")
