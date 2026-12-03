// routes/auth.js - Authentication routes
const express = require('express');
const router = express.Router();
const jwt = requirgit remote -vgit remote -ve('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// @route   POST /api/auth/login
// @desc    Login user and return JWT + user data
router.post('/login', async (req, res) => {
  const { email, password, role } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password required' });
  }
  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    if (role && user.role !== role) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '2h',
    });
    res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        studentId: user.studentId,
        registerNumber: user.registerNumber,
        department: user.department,
        section: user.section,
        academicYear: user.academicYear,
        batch: user.batch,
        cgpa: user.cgpa,
        status: user.status
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/auth/register
// @desc    Register new user (student or cdc)
router.post('/register', async (req, res) => {
  const { email, password, confirmPassword, role, name, studentId, registerNumber, department, section, academicYear, batch, cgpa } = req.body;
  
  // Validate required fields
  if (!email || !password || !confirmPassword || !role || !name || !registerNumber || !department || !academicYear) {
    return res.status(400).json({ message: 'All required fields must be filled' });
  }
  
  // Validate password match
  if (password !== confirmPassword) {
    return res.status(400).json({ message: 'Passwords do not match' });
  }
  
  // Validate password strength
  if (password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters long' });
  }
  
  // Validate institutional email for students
  if (role === 'student') {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@kpriet\.ac\.in$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: 'Only institutional email addresses (@kpriet.ac.in) are allowed for student registration' });
    }
  }
  
  try {
    // Check for duplicate email
    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(409).json({ message: 'Email address already registered' });
    }
    
    // Check for duplicate register number (for students)
    if (role === 'student' && registerNumber) {
      const existingRegisterNumber = await User.findOne({ registerNumber });
      if (existingRegisterNumber) {
        return res.status(409).json({ message: 'Register number already exists' });
      }
    }
    
    // Check for duplicate student ID (if provided)
    if (role === 'student' && studentId) {
      const existingStudentId = await User.findOne({ studentId });
      if (existingStudentId) {
        return res.status(409).json({ message: 'Student ID already exists' });
      }
    }
    
    // Create new user
    const newUser = new User({
      email, 
      passwordHash: password, // Will be hashed by pre-save middleware
      role, 
      name,
      studentId, 
      registerNumber, 
      department, 
      section, 
      academicYear, 
      batch, 
      cgpa
    });
    
    await newUser.save();
    
    // Generate JWT token
    const token = jwt.sign({ 
      id: newUser._id, 
      role: newUser.role,
      registerNumber: newUser.registerNumber 
    }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '2h',
    });
    
    res.status(201).json({
      success: true,
      token,
      user: {
        _id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        studentId: newUser.studentId,
        registerNumber: newUser.registerNumber,
        department: newUser.department,
        section: newUser.section,
        academicYear: newUser.academicYear,
        batch: newUser.batch,
        cgpa: newUser.cgpa
      },
      message: 'Registration successful! You can now login.'
    });
    
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error during registration',
      error: err.message 
    });
  }
});

// @route   GET /api/auth/me
// @desc    Get current user profile from JWT
router.get('/me', protect, async (req, res) => {
  try {
    res.json({
      _id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      studentId: req.user.studentId,
      registerNumber: req.user.registerNumber,
      department: req.user.department,
      section: req.user.section,
      academicYear: req.user.academicYear,
      batch: req.user.batch,
      cgpa: req.user.cgpa,
      status: req.user.status
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;


// @route   GET /api/auth/users/students
// @desc    Get all students (CDC only)
router.get('/users/students', protect, async (req, res) => {
  try {
    // Only CDC admins can access student list
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const students = await User.find({ role: 'student' })
      .select('-passwordHash')
      .sort({ name: 1 });
    
    res.json(students);
  } catch (err) {
    console.error('Error fetching students:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/auth/users/:id
// @desc    Get user by ID (CDC only)
router.get('/users/:id', protect, async (req, res) => {
  try {
    // Only CDC admins can access other user details
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const user = await User.findById(req.params.id).select('-passwordHash');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json(user);
  } catch (err) {
    console.error('Error fetching user:', err);
    res.status(500).json({ message: 'Server error' });
  }
});