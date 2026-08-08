USE hostel_db;

INSERT INTO meal_plans (plan_name, monthly_rate, per_meal_rate) VALUES
  ('Standard', 4500.00, 50.00),
  ('Premium', 6000.00, 65.00);

INSERT INTO rooms (room_no, block, capacity, status) VALUES
  ('A-101', 'Block A', 2, 'available'),
  ('A-102', 'Block A', 2, 'available'),
  ('B-201', 'Block B', 3, 'available');

INSERT INTO students (roll_no, full_name, email, phone, course) VALUES
  ('CS2024001', 'Rahul Sharma', 'rahul@college.edu', '9876543210', 'B.Tech CSE'),
  ('CS2024002', 'Priya Patel', 'priya@college.edu', '9876543211', 'B.Tech ECE');
