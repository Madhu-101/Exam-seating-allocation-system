import requests
import sys
import json
from datetime import datetime

class ExamSeatingAPITester:
    def __init__(self, base_url="http://127.0.0.1:8000"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'} if not files else {}

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, files=files)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if not success:
                details += f", Expected: {expected_status}"
                if response.text:
                    try:
                        error_data = response.json()
                        details += f", Error: {error_data.get('detail', response.text[:100])}"
                    except:
                        details += f", Response: {response.text[:100]}"

            self.log_test(name, success, details)
            return success, response.json() if success and response.text else {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_admin_login_valid(self):
        """Test admin login with valid credentials"""
        return self.run_test(
            "Admin Login (Valid)",
            "POST",
            "admin/login",
            200,
            data={"username": "admin", "password": "admin123"}
        )

    def test_admin_login_invalid(self):
        """Test admin login with invalid credentials"""
        return self.run_test(
            "Admin Login (Invalid)",
            "POST",
            "admin/login",
            401,
            data={"username": "admin", "password": "wrong"}
        )

    def test_student_login_valid(self):
        """Test student login with valid credentials"""
        return self.run_test(
            "Student Login (Valid)",
            "POST",
            "student/login",
            200,
            data={"usn": "4GW22IS001", "email": "student1@college.edu"}
        )

    def test_student_login_invalid(self):
        """Test student login with invalid credentials"""
        return self.run_test(
            "Student Login (Invalid)",
            "POST",
            "student/login",
            404,
            data={"usn": "INVALID", "email": "invalid@test.com"}
        )

    def test_upload_dataset(self):
        """Test Excel file upload"""
        try:
            with open('sample_students.xlsx', 'rb') as f:
                files = {'file': ('sample_students.xlsx', f, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
                return self.run_test(
                    "Upload Dataset",
                    "POST",
                    "admin/upload-dataset",
                    200,
                    files=files
                )
        except FileNotFoundError:
            self.log_test("Upload Dataset", False, "Sample Excel file not found at /tmp/sample_students.xlsx")
            return False, {}

    def test_get_students(self):
        """Test getting all students"""
        return self.run_test(
            "Get Students",
            "GET",
            "admin/students",
            200
        )

    def test_allocate_seats(self):
        """Test seat allocation"""
        exam_config = {
            "exam_date": "2024-12-15",
            "session": "morning",
            "block": "A",
            "room_from": 201,
            "room_to": 203,
            "room_except": [],
            "benches_per_room": 10,
            "years": ["2022", "2023"],
            "subjects": {"2022": "Artificial Intelligence", "2023": "Theory of Computation"}
        }
        return self.run_test(
            "Allocate Seats",
            "POST",
            "admin/allocate-seats",
            200,
            data=exam_config
        )

    def test_get_allocations(self):
        """Test getting all allocations"""
        return self.run_test(
            "Get Allocations",
            "GET",
            "admin/allocations",
            200
        )

    def test_student_allocation(self):
        """Test getting student allocation"""
        return self.run_test(
            "Get Student Allocation",
            "GET",
            "student/allocation/4GW22IS001",
            200
        )

    def test_classroom_layout(self):
        """Test getting classroom layout"""
        return self.run_test(
            "Get Classroom Layout",
            "GET",
            "student/classroom-layout/4GW22IS001",
            200
        )

    def test_delete_students(self):
        """Test deleting all students"""
        return self.run_test(
            "Delete Students",
            "DELETE",
            "admin/students",
            200
        )

    def test_delete_allocations(self):
        """Test deleting all allocations"""
        return self.run_test(
            "Delete Allocations",
            "DELETE",
            "admin/allocations",
            200
        )

    def run_all_tests(self):
        """Run all backend API tests"""
        print(f"🚀 Starting Backend API Tests for {self.base_url}")
        print("=" * 60)

        # Test authentication endpoints
        print("\n📋 Testing Authentication:")
        self.test_admin_login_valid()
        self.test_admin_login_invalid()
        
        # Clean up first
        print("\n🧹 Cleaning up existing data:")
        self.test_delete_students()
        self.test_delete_allocations()

        # Test data upload
        print("\n📤 Testing Data Upload:")
        self.test_upload_dataset()
        self.test_get_students()

        # Test student login (should work after upload)
        print("\n👨‍🎓 Testing Student Authentication:")
        self.test_student_login_valid()
        self.test_student_login_invalid()

        # Test seat allocation
        print("\n🪑 Testing Seat Allocation:")
        self.test_allocate_seats()
        self.test_get_allocations()

        # Test student-specific endpoints
        print("\n🎯 Testing Student-Specific Endpoints:")
        self.test_student_allocation()
        self.test_classroom_layout()

        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return True
        else:
            print("⚠️  Some tests failed. Check details above.")
            return False

def main():
    tester = ExamSeatingAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())