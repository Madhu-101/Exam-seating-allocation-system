import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { LogOut, Calendar, MapPin, BookOpen, User } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const StudentDashboard = () => {
  const navigate = useNavigate();
  const [usn, setUsn] = useState('');
  const [studentData, setStudentData] = useState(null);
  const [allocation, setAllocation] = useState(null);
  const [classroomLayout, setClassroomLayout] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUSN = localStorage.getItem('studentUSN');
    const storedData = localStorage.getItem('studentData');
    
    if (!storedUSN || !storedData) {
      navigate('/student/login');
      return;
    }

    setUsn(storedUSN);
    setStudentData(JSON.parse(storedData));
    fetchAllocation(storedUSN);
  }, []);

  const fetchAllocation = async (studentUSN) => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/student/classroom-layout/${studentUSN}`);
      setAllocation(response.data.student_allocation);
      setClassroomLayout(response.data);
    } catch (error) {
      if (error.response?.status === 404) {
        toast.error('No seat allocation found. Please contact admin.');
      } else {
        toast.error('Failed to fetch allocation');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('studentUSN');
    localStorage.removeItem('studentData');
    navigate('/student/login');
  };

  const renderClassroomLayout = () => {
    if (!classroomLayout) return null;

    const { room_allocations, benches_per_column, student_allocation } = classroomLayout;
    const columns = ['Left column', 'Center column', 'Right column'];
    
    // Create a map for quick lookup
    const seatMap = {};
    room_allocations.forEach(alloc => {
      const key = `${alloc.column}-${alloc.bench_number}-${alloc.side}`;
      seatMap[key] = alloc;
    });

    return (
      <div className="space-y-6">
        {/* Blackboard */}
        <div className="blackboard" data-testid="blackboard">
          BLACKBOARD
        </div>

        {/* Classroom Grid */}
        <div className="grid grid-cols-3 gap-8">
          {columns.map((column) => (
            <div key={column} className="space-y-4">
              <h3 className="text-center font-semibold text-slate-700 bg-slate-200 py-2 rounded">
                {column}
              </h3>
              <div className="space-y-3">
                {Array.from({ length: benches_per_column }, (_, i) => i + 1).map((benchNum) => (
                  <div key={benchNum} className="border-2 border-slate-300 rounded-lg p-2 bg-white">
                    <div className="text-xs text-center font-semibold mb-2 text-slate-600">
                      Bench {benchNum}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {['Left side', 'Middle', 'Right side'].map((side) => {
                        const key = `${column}-${benchNum}-${side}`;
                        const seatAlloc = seatMap[key];
                        const isStudentSeat = 
                          student_allocation.column === column &&
                          student_allocation.bench_number === benchNum &&
                          student_allocation.side === side;

                        return (
                          <div
                            key={side}
                            className={`seat-box ${
                              isStudentSeat ? 'highlighted' : seatAlloc ? 'allocated' : ''
                            }`}
                            data-testid={isStudentSeat ? 'student-seat' : undefined}
                          >
                            {isStudentSeat ? (
                              <div className="flex flex-col items-center text-center">
                                <div className="font-bold text-xs">YOU</div>
                                <div className="text-xs">{side.split(' ')[0][0]}</div>
                              </div>
                            ) : seatAlloc ? (
                              <div className="text-xs text-center">
                                {side.split(' ')[0][0]}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex justify-center gap-6 mt-8">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-gradient-to-br from-green-500 to-green-600 rounded"></div>
            <span className="text-sm">Your Seat</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-slate-200 border-2 border-slate-400 rounded"></div>
            <span className="text-sm">Occupied</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-slate-50 border-2 border-slate-300 rounded"></div>
            <span className="text-sm">Empty</span>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-xl text-slate-600">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 p-4" data-testid="student-dashboard">
      <div className="container mx-auto max-w-7xl">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-slate-800">Student Dashboard</h1>
          <Button 
            onClick={handleLogout} 
            variant="outline"
            data-testid="student-logout-btn"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </div>

        {allocation ? (
          <div className="space-y-6">
            {/* Student Info Card */}
            <Card data-testid="student-info-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-6 h-6" />
                  {studentData?.name}
                </CardTitle>
                <CardDescription>{usn} | {studentData?.branch} | Year {studentData?.year}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-4 gap-4">
                  <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                    <Calendar className="w-5 h-5 text-blue-600" />
                    <div>
                      <p className="text-xs text-slate-600">Exam Date</p>
                      <p className="font-semibold" data-testid="exam-date">{allocation.exam_date}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-lg">
                    <BookOpen className="w-5 h-5 text-purple-600" />
                    <div>
                      <p className="text-xs text-slate-600">Subject</p>
                      <p className="font-semibold" data-testid="subject">{allocation.subject}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                    <MapPin className="w-5 h-5 text-green-600" />
                    <div>
                      <p className="text-xs text-slate-600">Location</p>
                      <p className="font-semibold" data-testid="location">Block {allocation.block} - Room {allocation.room_number}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-orange-50 rounded-lg">
                    <Calendar className="w-5 h-5 text-orange-600" />
                    <div>
                      <p className="text-xs text-slate-600">Session</p>
                      <p className="font-semibold capitalize" data-testid="session">{allocation.session}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 p-4 bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg border-2 border-indigo-200">
                  <h3 className="font-semibold text-lg mb-2 text-indigo-900">Your Seat Details</h3>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-sm text-slate-600">Column</p>
                      <p className="font-bold text-indigo-700" data-testid="column">{allocation.column}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Bench Number</p>
                      <p className="font-bold text-indigo-700" data-testid="bench">{allocation.bench_number}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Side of Bench</p>
                      <p className="font-bold text-indigo-700" data-testid="side">{allocation.side}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Classroom Layout */}
            <Card data-testid="classroom-layout-card">
              <CardHeader>
                <CardTitle>Classroom Layout</CardTitle>
                <CardDescription>
                  Your seat is highlighted in green - Block {allocation.block}, Room {allocation.room_number}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {renderClassroomLayout()}
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-lg text-slate-600">No seat allocation found. Please contact admin.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default StudentDashboard;