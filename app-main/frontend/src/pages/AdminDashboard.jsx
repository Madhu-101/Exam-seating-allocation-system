import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Upload, Settings, Eye, Trash2, LogOut, Plus, X, FileSpreadsheet, Users2 } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [batches, setBatches] = useState([]);
  const [allocations, setAllocations] = useState({});
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const [examConfig, setExamConfig] = useState({
    exam_date: '',
    session: 'morning',
    block: 'A',
    room_from: '',
    room_to: '',
    room_except: [],
    benches_per_room: '',
    years: [],
    subjects: {}
  });
  
  const [exceptRoom, setExceptRoom] = useState('');
  const [yearInput, setYearInput] = useState('');

  useEffect(() => {
    const isAuth = localStorage.getItem('adminAuth');
    if (!isAuth) {
      navigate('/admin/login');
    }
    fetchBatches();
    fetchAllocations();
  }, []);

  const fetchBatches = async () => {
    try {
      const response = await axios.get(`${API}/admin/batches`);
      setBatches(response.data.batches);
    } catch (error) {
      console.error('Error fetching batches:', error);
    }
  };

  const fetchAllocations = async () => {
    try {
      const response = await axios.get(`${API}/admin/allocations`);
      setAllocations(response.data.allocations);
    } catch (error) {
      console.error('Error fetching allocations:', error);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById('file-input');
    const files = fileInput?.files;
    
    if (!files || files.length === 0) {
      toast.error('Please select at least one file');
      return;
    }

    if (files.length > 3) {
      toast.error('Maximum 3 files can be uploaded at once');
      return;
    }

    if (batches.length + files.length > 3) {
      toast.error(`You can only have maximum 3 batches. Currently ${batches.length} batch(es) exist.`);
      return;
    }

    setUploading(true);

    try {
      for (let i = 0; i < files.length; i++) {
        const formData = new FormData();
        formData.append('file', files[i]);

        const response = await axios.post(`${API}/admin/upload-dataset`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success(`${files[i].name}: ${response.data.message}`);
      }
      
      fileInput.value = '';
      fetchBatches();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteBatch = async (batchId) => {
    if (!window.confirm('Are you sure you want to delete this batch?')) return;
    
    try {
      const response = await axios.delete(`${API}/admin/batches/${batchId}`);
      toast.success(response.data.message);
      fetchBatches();
    } catch (error) {
      toast.error('Failed to delete batch');
    }
  };

  const handleDeleteAllStudents = async () => {
    if (!window.confirm('Are you sure you want to delete ALL students?')) return;
    
    try {
      const response = await axios.delete(`${API}/admin/students`);
      toast.success(response.data.message);
      fetchBatches();
    } catch (error) {
      toast.error('Failed to delete students');
    }
  };

  const handleDeleteAllocations = async () => {
    if (!window.confirm('Are you sure you want to delete all allocations?')) return;
    
    try {
      const response = await axios.delete(`${API}/admin/allocations`);
      toast.success(response.data.message);
      fetchAllocations();
    } catch (error) {
      toast.error('Failed to delete allocations');
    }
  };

  const handleDeleteSpecificAllocation = async (date, session) => {
    if (!window.confirm(`Delete allocations for ${date} (${session})?`)) return;
    
    try {
      const response = await axios.delete(`${API}/admin/allocations/${date}/${session}`);
      toast.success(response.data.message);
      fetchAllocations();
    } catch (error) {
      toast.error('Failed to delete allocation');
    }
  };

  const addExceptRoom = () => {
    if (exceptRoom && !examConfig.room_except.includes(parseInt(exceptRoom))) {
      setExamConfig({
        ...examConfig,
        room_except: [...examConfig.room_except, parseInt(exceptRoom)]
      });
      setExceptRoom('');
    }
  };

  const removeExceptRoom = (room) => {
    setExamConfig({
      ...examConfig,
      room_except: examConfig.room_except.filter(r => r !== room)
    });
  };

  const addYear = () => {
    if (yearInput && !examConfig.years.includes(yearInput)) {
      const newYears = [...examConfig.years, yearInput];
      setExamConfig({
        ...examConfig,
        years: newYears,
        subjects: { ...examConfig.subjects, [yearInput]: '' }
      });
      setYearInput('');
    }
  };

  const removeYear = (year) => {
    const newSubjects = { ...examConfig.subjects };
    delete newSubjects[year];
    setExamConfig({
      ...examConfig,
      years: examConfig.years.filter(y => y !== year),
      subjects: newSubjects
    });
  };

  const handleSubjectChange = (year, subject) => {
    setExamConfig({
      ...examConfig,
      subjects: { ...examConfig.subjects, [year]: subject }
    });
  };

  const handleAllocateSeats = async (e) => {
    e.preventDefault();
    
    if (examConfig.years.length === 0) {
      toast.error('Please add at least one year');
      return;
    }

    if (examConfig.years.length > 2) {
      toast.error('Maximum 2 years allowed');
      return;
    }

    for (let year of examConfig.years) {
      if (!examConfig.subjects[year]) {
        toast.error(`Please enter subject for year ${year}`);
        return;
      }
    }

    if (examConfig.benches_per_room % 3 !== 0) {
      toast.error('Benches per room must be divisible by 3 (for 3 columns)');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/admin/allocate-seats`, examConfig);
      toast.success(response.data.message);
      fetchAllocations();
      setExamConfig({
        exam_date: '',
        session: 'morning',
        block: 'A',
        room_from: '',
        room_to: '',
        room_except: [],
        benches_per_room: '',
        years: [],
        subjects: {}
      });
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Allocation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminAuth');
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-6" data-testid="admin-dashboard">
      <div className="container mx-auto max-w-7xl">
        <div className="flex justify-between items-center mb-10">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Admin Dashboard</h1>
            <p className="text-white/80">Manage exam seating allocations</p>
          </div>
          <Button 
            onClick={handleLogout} 
            variant="outline"
            className="bg-white/20 backdrop-blur-lg border-white/30 text-white hover:bg-white/30"
            data-testid="admin-logout-btn"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </div>

        <Tabs defaultValue="upload" className="space-y-8">
          <TabsList className="grid w-full grid-cols-3 max-w-2xl bg-white/20 backdrop-blur-lg border border-white/30 p-1">
            <TabsTrigger value="upload" className="data-[state=active]:bg-white data-[state=active]:text-indigo-600" data-testid="upload-tab">
              <Upload className="w-4 h-4 mr-2" />
              Upload Dataset
            </TabsTrigger>
            <TabsTrigger value="allocate" className="data-[state=active]:bg-white data-[state=active]:text-indigo-600" data-testid="allocate-tab">
              <Settings className="w-4 h-4 mr-2" />
              Allocate Seats
            </TabsTrigger>
            <TabsTrigger value="view" className="data-[state=active]:bg-white data-[state=active]:text-indigo-600" data-testid="view-tab">
              <Eye className="w-4 h-4 mr-2" />
              View Allocations
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" data-testid="upload-content" className="fade-in">
            <Card className="glass-card border-0">
              <CardHeader>
                <CardTitle className="text-2xl flex items-center gap-2">
                  <FileSpreadsheet className="w-6 h-6 text-indigo-600" />
                  Upload Student Dataset
                </CardTitle>
                <CardDescription className="text-base">
                  Upload Excel files containing: Name, USN, Email, Branch, Year (Maximum 3 batches allowed)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <form onSubmit={handleFileUpload} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="file-input" className="text-lg">Excel Files</Label>
                    <Input
                      id="file-input"
                      type="file"
                      accept=".xlsx,.xls"
                      multiple
                      className="cursor-pointer"
                      data-testid="file-upload-input"
                    />
                    <p className="text-sm text-gray-500">You can select multiple files (max 3 at once)</p>
                  </div>
                  <div className="flex gap-3">
                    <Button 
                      type="submit" 
                      disabled={uploading || batches.length >= 3}
                      className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                      data-testid="upload-submit-btn"
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      {uploading ? 'Uploading...' : 'Upload Datasets'}
                    </Button>
                    <Button 
                      type="button" 
                      variant="destructive" 
                      onClick={handleDeleteAllStudents}
                      disabled={batches.length === 0}
                      data-testid="delete-students-btn"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete All Students
                    </Button>
                  </div>
                </form>
                
                <div className="mt-8">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-semibold flex items-center gap-2">
                      <Users2 className="w-5 h-5" />
                      Uploaded Batches: {batches.length}/3
                    </h3>
                  </div>
                  
                  {batches.length > 0 ? (
                    <div className="grid gap-4">
                      {batches.map((batch, idx) => (
                        <div key={idx} className="batch-card">
                          <div className="flex justify-between items-start mb-3">
                            <div>
                              <h4 className="text-lg font-semibold text-indigo-700">Year {batch.year}</h4>
                              <p className="text-sm text-gray-600">{batch.count} students</p>
                            </div>
                            <Button 
                              size="sm" 
                              variant="destructive"
                              onClick={() => handleDeleteBatch(batch.batch_id)}
                              data-testid={`delete-batch-${idx}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                          <div className="max-h-48 overflow-y-auto border rounded-lg">
                            <table className="w-full text-sm">
                              <thead className="bg-gray-50 sticky top-0">
                                <tr>
                                  <th className="text-left p-3 font-semibold">USN</th>
                                  <th className="text-left p-3 font-semibold">Name</th>
                                  <th className="text-left p-3 font-semibold">Branch</th>
                                  <th className="text-left p-3 font-semibold">Email</th>
                                </tr>
                              </thead>
                              <tbody>
                                {batch.students.slice(0, 50).map((student, sidx) => (
                                  <tr key={sidx} className="border-b hover:bg-gray-50">
                                    <td className="p-3">{student.usn}</td>
                                    <td className="p-3">{student.name}</td>
                                    <td className="p-3">{student.branch}</td>
                                    <td className="p-3 text-xs">{student.email}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                      <FileSpreadsheet className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500 text-lg">No datasets uploaded yet</p>
                      <p className="text-gray-400 text-sm">Upload Excel files to get started</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="allocate" data-testid="allocate-content" className="fade-in">
            <Card className="glass-card border-0">
              <CardHeader>
                <CardTitle className="text-2xl flex items-center gap-2">
                  <Settings className="w-6 h-6 text-indigo-600" />
                  Configure Exam & Allocate Seats
                </CardTitle>
                <CardDescription className="text-base">
                  Set exam parameters and allocate seats automatically
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAllocateSeats} className="space-y-6">
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="exam_date" className="text-base font-semibold">Exam Date</Label>
                      <Input
                        id="exam_date"
                        type="date"
                        value={examConfig.exam_date}
                        onChange={(e) => setExamConfig({ ...examConfig, exam_date: e.target.value })}
                        required
                        className="input-field"
                        data-testid="exam-date-input"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="session" className="text-base font-semibold">Session</Label>
                      <Select 
                        value={examConfig.session} 
                        onValueChange={(value) => setExamConfig({ ...examConfig, session: value })}
                      >
                        <SelectTrigger className="input-field" data-testid="session-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="morning">Morning Session</SelectItem>
                          <SelectItem value="afternoon">Afternoon Session</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="block" className="text-base font-semibold">Block</Label>
                      <Select 
                        value={examConfig.block} 
                        onValueChange={(value) => setExamConfig({ ...examConfig, block: value })}
                      >
                        <SelectTrigger className="input-field" data-testid="block-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="A">Block A</SelectItem>
                          <SelectItem value="B">Block B</SelectItem>
                          <SelectItem value="C">Block C</SelectItem>
                          <SelectItem value="D">Block D</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="benches" className="text-base font-semibold">Benches per Room (Total)</Label>
                      <Input
                        id="benches"
                        type="number"
                        placeholder="e.g., 30 (must be divisible by 3)"
                        value={examConfig.benches_per_room}
                        onChange={(e) => setExamConfig({ ...examConfig, benches_per_room: parseInt(e.target.value) })}
                        required
                        className="input-field"
                        data-testid="benches-input"
                      />
                      <p className="text-sm text-gray-500">Will be divided equally across 3 columns</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="room_from" className="text-base font-semibold">Room From</Label>
                      <Input
                        id="room_from"
                        type="number"
                        placeholder="201"
                        value={examConfig.room_from}
                        onChange={(e) => setExamConfig({ ...examConfig, room_from: parseInt(e.target.value) })}
                        required
                        className="input-field"
                        data-testid="room-from-input"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="room_to" className="text-base font-semibold">Room To</Label>
                      <Input
                        id="room_to"
                        type="number"
                        placeholder="206"
                        value={examConfig.room_to}
                        onChange={(e) => setExamConfig({ ...examConfig, room_to: parseInt(e.target.value) })}
                        required
                        className="input-field"
                        data-testid="room-to-input"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="room_except" className="text-base font-semibold">Except Room</Label>
                      <div className="flex gap-2">
                        <Input
                          id="room_except"
                          type="number"
                          placeholder="203"
                          value={exceptRoom}
                          onChange={(e) => setExceptRoom(e.target.value)}
                          className="input-field"
                          data-testid="room-except-input"
                        />
                        <Button type="button" onClick={addExceptRoom} size="sm" data-testid="add-except-btn">
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                      {examConfig.room_except.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {examConfig.room_except.map((room) => (
                            <span key={room} className="bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full text-sm flex items-center gap-2 font-medium">
                              {room}
                              <X className="w-3 h-3 cursor-pointer" onClick={() => removeExceptRoom(room)} />
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 p-4 bg-indigo-50 rounded-lg border-2 border-indigo-200">
                    <Label className="text-base font-semibold">Years & Subjects (Max 2)</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="e.g., 2022"
                        value={yearInput}
                        onChange={(e) => setYearInput(e.target.value)}
                        className="input-field"
                        data-testid="year-input"
                      />
                      <Button 
                        type="button" 
                        onClick={addYear} 
                        disabled={examConfig.years.length >= 2}
                        className="bg-indigo-600 hover:bg-indigo-700"
                        data-testid="add-year-btn"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Add Year
                      </Button>
                    </div>
                    {examConfig.years.length > 0 && (
                      <div className="space-y-3 mt-4">
                        {examConfig.years.map((year) => (
                          <div key={year} className="flex items-center gap-3 p-4 bg-white rounded-lg shadow-sm">
                            <span className="font-bold text-indigo-700 min-w-20 text-lg">{year}:</span>
                            <Input
                              placeholder="Subject name"
                              value={examConfig.subjects[year] || ''}
                              onChange={(e) => handleSubjectChange(year, e.target.value)}
                              className="flex-1 input-field"
                              data-testid={`subject-input-${year}`}
                            />
                            <Button 
                              type="button" 
                              variant="destructive" 
                              size="sm" 
                              onClick={() => removeYear(year)}
                              data-testid={`remove-year-${year}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full py-6 text-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700" 
                    disabled={loading}
                    data-testid="allocate-seats-btn"
                  >
                    <Settings className="w-5 h-5 mr-2" />
                    {loading ? 'Allocating Seats...' : 'Allocate Seats'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="view" data-testid="view-content" className="fade-in">
            <Card className="glass-card border-0">
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle className="text-2xl flex items-center gap-2">
                      <Eye className="w-6 h-6 text-indigo-600" />
                      View Allocations
                    </CardTitle>
                    <CardDescription className="text-base">
                      All seat allocations grouped by date and session
                    </CardDescription>
                  </div>
                  <Button 
                    variant="destructive" 
                    onClick={handleDeleteAllocations}
                    disabled={Object.keys(allocations).length === 0}
                    data-testid="delete-all-allocations-btn"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete All
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {Object.keys(allocations).length === 0 ? (
                  <div className="text-center py-16 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                    <Eye className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 text-lg">No allocations yet</p>
                    <p className="text-gray-400 text-sm">Allocate seats to view them here</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {Object.entries(allocations).map(([date, sessions]) => (
                      <div key={date} className="allocation-card">
                        <h3 className="text-2xl font-bold text-indigo-700 mb-6">📅 {date}</h3>
                        
                        {sessions.morning && (
                          <div className="mb-6 pl-6 border-l-4 border-yellow-400 bg-yellow-50 rounded-r-lg p-4">
                            <div className="flex justify-between items-center mb-4">
                              <h4 className="text-xl font-semibold text-yellow-700 flex items-center gap-2">
                                ☀️ Morning Session ({sessions.morning.length} students)
                              </h4>
                              <Button 
                                size="sm" 
                                variant="destructive" 
                                onClick={() => handleDeleteSpecificAllocation(date, 'morning')}
                                data-testid={`delete-${date}-morning`}
                              >
                                <Trash2 className="w-3 h-3 mr-1" />
                                Delete
                              </Button>
                            </div>
                            <div className="max-h-64 overflow-y-auto bg-white rounded-lg border">
                              <table className="w-full text-sm">
                                <thead className="bg-gray-50 sticky top-0">
                                  <tr>
                                    <th className="text-left p-3 font-semibold">USN</th>
                                    <th className="text-left p-3 font-semibold">Name</th>
                                    <th className="text-left p-3 font-semibold">Subject</th>
                                    <th className="text-left p-3 font-semibold">Block</th>
                                    <th className="text-left p-3 font-semibold">Room</th>
                                    <th className="text-left p-3 font-semibold">Bench</th>
                                    <th className="text-left p-3 font-semibold">Position</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {sessions.morning.slice(0, 100).map((alloc, idx) => (
                                    <tr key={idx} className="border-b hover:bg-gray-50">
                                      <td className="p-3 font-medium">{alloc.student_usn}</td>
                                      <td className="p-3">{alloc.student_name}</td>
                                      <td className="p-3">{alloc.subject}</td>
                                      <td className="p-3">{alloc.block}</td>
                                      <td className="p-3">{alloc.room_number}</td>
                                      <td className="p-3">{alloc.bench_number}</td>
                                      <td className="p-3 text-xs">{alloc.column} - {alloc.side}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                        
                        {sessions.afternoon && (
                          <div className="mb-4 pl-6 border-l-4 border-orange-400 bg-orange-50 rounded-r-lg p-4">
                            <div className="flex justify-between items-center mb-4">
                              <h4 className="text-xl font-semibold text-orange-700 flex items-center gap-2">
                                🌅 Afternoon Session ({sessions.afternoon.length} students)
                              </h4>
                              <Button 
                                size="sm" 
                                variant="destructive" 
                                onClick={() => handleDeleteSpecificAllocation(date, 'afternoon')}
                                data-testid={`delete-${date}-afternoon`}
                              >
                                <Trash2 className="w-3 h-3 mr-1" />
                                Delete
                              </Button>
                            </div>
                            <div className="max-h-64 overflow-y-auto bg-white rounded-lg border">
                              <table className="w-full text-sm">
                                <thead className="bg-gray-50 sticky top-0">
                                  <tr>
                                    <th className="text-left p-3 font-semibold">USN</th>
                                    <th className="text-left p-3 font-semibold">Name</th>
                                    <th className="text-left p-3 font-semibold">Subject</th>
                                    <th className="text-left p-3 font-semibold">Block</th>
                                    <th className="text-left p-3 font-semibold">Room</th>
                                    <th className="text-left p-3 font-semibold">Bench</th>
                                    <th className="text-left p-3 font-semibold">Position</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {sessions.afternoon.slice(0, 100).map((alloc, idx) => (
                                    <tr key={idx} className="border-b hover:bg-gray-50">
                                      <td className="p-3 font-medium">{alloc.student_usn}</td>
                                      <td className="p-3">{alloc.student_name}</td>
                                      <td className="p-3">{alloc.subject}</td>
                                      <td className="p-3">{alloc.block}</td>
                                      <td className="p-3">{alloc.room_number}</td>
                                      <td className="p-3">{alloc.bench_number}</td>
                                      <td className="p-3 text-xs">{alloc.column} - {alloc.side}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>9
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;