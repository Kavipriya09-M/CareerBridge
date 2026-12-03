// routes/companies.js - Company drive management routes
const express = require('express');
const router = express.Router();
const Company = require('../models/Company');
const User = require('../models/User');
const auth = require('../middleware/auth');

// Get all companies (with filtering)
router.get('/', auth, async (req, res) => {
  try {
    const { status, industry, upcoming } = req.query;
    let filter = {};
    
    if (status && status !== 'all') filter.status = status;
    if (industry && industry !== 'all') filter.industry = industry;
    
    if (upcoming === 'true') {
      filter.driveDate = { $gte: new Date() };
      filter.status = 'upcoming';
    }
    
    const companies = await Company.find(filter)
      .populate('createdBy', 'name email')
      .sort({ driveDate: 1 });
    
    res.json(companies);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single company
router.get('/:id', auth, async (req, res) => {
  try {
    const company = await Company.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('registeredStudents.student', 'name email studentId department cgpa');
    
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    
    res.json(company);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new company
router.post('/', auth, async (req, res) => {
  try {
    // Only CDC admins can create companies
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const companyData = {
      ...req.body,
      createdBy: req.user.id,
      status: req.body.status || 'upcoming',
      totalRegistered: 0,
      totalSelected: 0
    };
    
    const company = new Company(companyData);
    await company.save();
    
    res.status(201).json(company);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update company
router.put('/:id', auth, async (req, res) => {
  try {
    // Only CDC admins or creator can update
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    
    if (req.user.role !== 'cdc' && company.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    Object.assign(company, req.body);
    await company.save();
    
    res.json(company);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete company
router.delete('/:id', auth, async (req, res) => {
  try {
    // Only CDC admins or creator can delete
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    
    if (req.user.role !== 'cdc' && company.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    await company.deleteOne();
    res.json({ message: 'Company deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Register student for company drive
router.post('/:id/register', auth, async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    
    // Check if registration is open
    if (company.registrationDeadline < new Date()) {
      return res.status(400).json({ message: 'Registration deadline has passed' });
    }
    
    if (company.status !== 'upcoming' && company.status !== 'ongoing') {
      return res.status(400).json({ message: 'Registration is not open for this drive' });
    }
    
    // Check if student is already registered
    const existingRegistration = company.registeredStudents.find(
      reg => reg.student.toString() === req.user.id
    );
    
    if (existingRegistration) {
      return res.status(400).json({ message: 'Already registered for this drive' });
    }
    
    // Check eligibility criteria
    const student = await User.findById(req.user.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    // Check CGPA
    if (company.eligibilityCriteria.cgpaMin > 0 && student.cgpa < company.eligibilityCriteria.cgpaMin) {
      return res.status(400).json({ 
        message: `Minimum CGPA required: ${company.eligibilityCriteria.cgpaMin}. Your CGPA: ${student.cgpa || 'Not available'}` 
      });
    }
    
    // Check department eligibility
    if (company.eligibilityCriteria.targetDepartments.length > 0 &&
        !company.eligibilityCriteria.targetDepartments.includes(student.department)) {
      return res.status(400).json({ 
        message: `This drive is only for ${company.eligibilityCriteria.targetDepartments.join(', ')} departments` 
      });
    }
    
    // Check year eligibility
    if (company.eligibilityCriteria.targetYears.length > 0 &&
        !company.eligibilityCriteria.targetYears.includes(student.academicYear)) {
      return res.status(400).json({ 
        message: `This drive is only for ${company.eligibilityCriteria.targetYears.join(', ')} years` 
      });
    }
    
    // Register student
    company.registeredStudents.push({
      student: req.user.id,
      registrationDate: new Date(),
      status: 'registered',
      finalStatus: 'pending'
    });
    
    company.totalRegistered += 1;
    await company.save();
    
    res.json({ 
      message: 'Successfully registered for company drive',
      registration: company.registeredStudents[company.registeredStudents.length - 1]
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update student registration status (CDC only)
router.put('/:id/registrations/:studentId', auth, async (req, res) => {
  try {
    // Only CDC admins can update registration status
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    
    const registration = company.registeredStudents.find(
      reg => reg.student.toString() === req.params.studentId
    );
    
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }
    
    // Update registration status
    Object.assign(registration, req.body);
    
    // Update counts if final status changed
    if (req.body.finalStatus === 'selected') {
      company.totalSelected += 1;
    } else if (registration.finalStatus === 'selected' && req.body.finalStatus !== 'selected') {
      company.totalSelected -= 1;
    }
    
    await company.save();
    
    res.json({ 
      message: 'Registration updated successfully',
      registration 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get company statistics
router.get('/:id/stats', auth, async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    
    const stats = {
      totalRegistered: company.totalRegistered,
      totalSelected: company.totalSelected,
      selectionRate: company.totalRegistered > 0 
        ? ((company.totalSelected / company.totalRegistered) * 100).toFixed(2) 
        : 0,
      
      // Department-wise registration
      departmentStats: {},
      yearStats: {},
      statusStats: {
        registered: 0,
        shortlisted: 0,
        rejected: 0,
        selected: 0
      }
    };
    
    // Populate for detailed analysis
    await company.populate('registeredStudents.student', 'department academicYear');
    
    company.registeredStudents.forEach(registration => {
      const student = registration.student;
      
      // Department stats
      if (student && student.department) {
        stats.departmentStats[student.department] = (stats.departmentStats[student.department] || 0) + 1;
      }
      
      // Year stats
      if (student && student.academicYear) {
        stats.yearStats[student.academicYear] = (stats.yearStats[student.academicYear] || 0) + 1;
      }
      
      // Status stats
      if (registration.status) {
        stats.statusStats[registration.status] = (stats.statusStats[registration.status] || 0) + 1;
      }
    });
    
    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Search companies
router.get('/search/:query', auth, async (req, res) => {
  try {
    const query = req.params.query;
    const companies = await Company.find({
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { jobRole: { $regex: query, $options: 'i' } },
        { industry: { $regex: query, $options: 'i' } },
        { jobLocation: { $regex: query, $options: 'i' } }
      ]
    }).sort({ driveDate: 1 }).limit(20);
    
    res.json(companies);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get upcoming drives
router.get('/upcoming/list', auth, async (req, res) => {
  try {
    const upcomingDrives = await Company.find({
      driveDate: { $gte: new Date() },
      status: 'upcoming'
    })
    .populate('createdBy', 'name')
    .sort({ driveDate: 1 })
    .limit(10);
    
    res.json(upcomingDrives);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;