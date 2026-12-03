// routes/assessmentResults.js - Assessment results tracking routes
const express = require('express');
const router = express.Router();
const AssessmentResult = require('../models/AssessmentResult');
const User = require('../models/User');
const Task = require('../models/Task');
const Round = require('../models/Round');
const Company = require('../models/Company');
const auth = require('../middleware/auth');

// Get all assessment results (with filtering)
router.get('/', auth, async (req, res) => {
  try {
    const { 
      studentId, 
      assessmentId, 
      companyId,
      status,
      startDate,
      endDate,
      page = 1,
      limit = 20
    } = req.query;
    
    let filter = {};
    
    // Students can only see their own results
    if (req.user.role === 'student') {
      filter.student = req.user.id;
    } else if (studentId) {
      filter.student = studentId;
    }
    
    if (assessmentId) filter.assessment = assessmentId;
    if (companyId) filter.company = companyId;
    if (status && status !== 'all') filter.finalStatus = status;
    
    // Date filtering
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [results, total] = await Promise.all([
      AssessmentResult.find(filter)
        .populate('student', 'name email studentId department cgpa')
        .populate('assessment', 'title type description')
        .populate('company', 'name jobRole ctcOffered')
        .populate('roundResults.roundId', 'name roundType')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      AssessmentResult.countDocuments(filter)
    ]);
    
    res.json({
      results,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single assessment result
router.get('/:id', auth, async (req, res) => {
  try {
    const result = await AssessmentResult.findById(req.params.id)
      .populate('student', 'name email studentId department cgpa')
      .populate('assessment', 'title type description')
      .populate('company', 'name jobRole ctcOffered')
      .populate('roundResults.roundId', 'name roundType duration passingScore')
      .populate('roundResults.answers.questionId', 'questionText questionType category difficulty options correctAnswer');
    
    if (!result) {
      return res.status(404).json({ message: 'Assessment result not found' });
    }
    
    // Check access permissions
    if (req.user.role === 'student' && result.student._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied. Can only view your own results.' });
    }
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create assessment result (start assessment)
router.post('/', auth, async (req, res) => {
  try {
    const { assessmentId, companyId } = req.body;
    
    // Check if student is eligible for this assessment
    const assessment = await Task.findById(assessmentId);
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found' });
    }
    
    // Check if already started
    const existingResult = await AssessmentResult.findOne({
      student: req.user.id,
      assessment: assessmentId,
      finalStatus: { $in: ['not_started', 'in_progress'] }
    });
    
    if (existingResult) {
      return res.status(400).json({ 
        message: 'Assessment already in progress',
        result: existingResult 
      });
    }
    
    // Get rounds for this assessment
    const rounds = await Round.find({ 
      assessmentId: assessmentId,
      status: { $in: ['scheduled', 'active'] }
    }).sort({ sequence: 1 });
    
    // Prepare round results
    const roundResults = rounds.map(round => ({
      roundId: round._id,
      roundName: round.name,
      roundType: round.roundType,
      totalQuestions: round.totalQuestions,
      passingScore: round.passingScore,
      status: 'not_started'
    }));
    
    const resultData = {
      student: req.user.id,
      assessment: assessmentId,
      company: companyId,
      registrationId: `AR${Date.now()}${Math.floor(Math.random() * 1000)}`,
      startTime: new Date(),
      totalRounds: rounds.length,
      roundResults: roundResults,
      finalStatus: 'in_progress'
    };
    
    const result = new AssessmentResult(resultData);
    await result.save();
    
    // Update user's assessment count
    await User.findByIdAndUpdate(req.user.id, {
      $inc: { totalAssessments: 1 }
    });
    
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update round result (submit round answers)
router.put('/:id/rounds/:roundId', auth, async (req, res) => {
  try {
    const { answers, endTime } = req.body;
    
    const result = await AssessmentResult.findById(req.params.id);
    if (!result) {
      return res.status(404).json({ message: 'Assessment result not found' });
    }
    
    // Check access permissions
    if (req.user.role === 'student' && result.student.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Find the round result
    const roundIndex = result.roundResults.findIndex(
      r => r.roundId.toString() === req.params.roundId
    );
    
    if (roundIndex === -1) {
      return res.status(404).json({ message: 'Round not found in assessment' });
    }
    
    const roundResult = result.roundResults[roundIndex];
    
    // Calculate score
    let score = 0;
    let correctAnswers = 0;
    
    if (answers && Array.isArray(answers)) {
      roundResult.answers = answers;
      
      // Calculate score based on answers
      for (const answer of answers) {
        if (answer.isCorrect) {
          correctAnswers++;
          score += answer.pointsAwarded || 1;
        }
      }
      
      roundResult.questionsAttempted = answers.length;
      roundResult.correctAnswers = correctAnswers;
      roundResult.score = score;
      roundResult.isPassed = score >= roundResult.passingScore;
    }
    
    roundResult.endTime = endTime ? new Date(endTime) : new Date();
    roundResult.status = 'completed';
    
    // Update overall result
    result.roundResults[roundIndex] = roundResult;
    result.roundsCompleted += 1;
    
    if (roundResult.isPassed) {
      result.roundsPassed += 1;
    }
    
    // Calculate overall score
    const totalScore = result.roundResults.reduce((sum, r) => sum + (r.score || 0), 0);
    const maxScore = result.roundResults.reduce((sum, r) => sum + (r.totalPoints || 0), 0);
    
    result.overallScore = maxScore > 0 ? ((totalScore / maxScore) * 100) : 0;
    
    // Check if all rounds completed
    if (result.roundsCompleted === result.totalRounds) {
      const allRoundsPassed = result.roundResults.every(r => r.isPassed);
      result.finalStatus = allRoundsPassed ? 'qualified' : 'disqualified';
      result.endTime = new Date();
      
      // Update user's completed assessments
      await User.findByIdAndUpdate(result.student, {
        $inc: { assessmentsCompleted: 1 }
      });
    }
    
    await result.save();
    
    res.json({
      message: 'Round results updated successfully',
      roundResult: roundResult,
      overallResult: {
        overallScore: result.overallScore,
        roundsCompleted: result.roundsCompleted,
        roundsPassed: result.roundsPassed,
        finalStatus: result.finalStatus
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Submit final assessment result
router.put('/:id/submit', auth, async (req, res) => {
  try {
    const { feedback, finalStatus, rank, percentile, certificateUrl } = req.body;
    
    const result = await AssessmentResult.findById(req.params.id);
    if (!result) {
      return res.status(404).json({ message: 'Assessment result not found' });
    }
    
    // Only CDC admins can submit final results
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    result.feedback = feedback || result.feedback;
    result.finalStatus = finalStatus || result.finalStatus;
    result.rank = rank || result.rank;
    result.percentile = percentile || result.percentile;
    result.certificateUrl = certificateUrl || result.certificateUrl;
    
    if (!result.endTime) {
      result.endTime = new Date();
    }
    
    // Update company registration status if applicable
    if (result.company && result.finalStatus === 'selected') {
      await Company.findOneAndUpdate(
        { 
          _id: result.company,
          'registeredStudents.student': result.student 
        },
        {
          $set: { 
            'registeredStudents.$.finalStatus': 'selected',
            'registeredStudents.$.status': 'selected'
          },
          $inc: { totalSelected: 1 }
        }
      );
    }
    
    await result.save();
    
    res.json({
      message: 'Assessment result submitted successfully',
      result: result
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get student's assessment results
router.get('/student/:studentId', auth, async (req, res) => {
  try {
    const studentId = req.params.studentId;
    
    // Check access permissions
    if (req.user.role === 'student' && studentId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const results = await AssessmentResult.find({ student: studentId })
      .populate('assessment', 'title type description')
      .populate('company', 'name jobRole')
      .sort({ createdAt: -1 });
    
    // Calculate statistics
    const totalResults = results.length;
    const completedResults = results.filter(r => r.finalStatus === 'completed' || r.finalStatus === 'qualified' || r.finalStatus === 'selected').length;
    const avgScore = results.length > 0 
      ? results.reduce((sum, r) => sum + (r.overallScore || 0), 0) / results.length 
      : 0;
    
    const bestResult = results.length > 0 
      ? results.reduce((best, current) => 
          (current.overallScore || 0) > (best.overallScore || 0) ? current : best
        )
      : null;
    
    res.json({
      results,
      statistics: {
        totalAssessments: totalResults,
        completedAssessments: completedResults,
        averageScore: avgScore.toFixed(2),
        bestScore: bestResult ? bestResult.overallScore : 0,
        bestAssessment: bestResult ? bestResult.assessment.title : 'N/A'
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get assessment leaderboard
router.get('/assessment/:assessmentId/leaderboard', auth, async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    
    const leaderboard = await AssessmentResult.find({ 
      assessment: req.params.assessmentId,
      finalStatus: { $in: ['completed', 'qualified', 'selected'] }
    })
    .populate('student', 'name studentId department cgpa')
    .sort({ overallScore: -1, createdAt: 1 })
    .limit(parseInt(limit));
    
    // Add ranks
    const rankedLeaderboard = leaderboard.map((result, index) => ({
      rank: index + 1,
      student: result.student,
      score: result.overallScore,
      percentile: ((index + 1) / leaderboard.length) * 100,
      completedAt: result.endTime || result.updatedAt
    }));
    
    res.json(rankedLeaderboard);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get assessment statistics
router.get('/assessment/:assessmentId/stats', auth, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const stats = await AssessmentResult.aggregate([
      { $match: { assessment: mongoose.Types.ObjectId(req.params.assessmentId) } },
      {
        $group: {
          _id: null,
          totalParticipants: { $sum: 1 },
          completedParticipants: { 
            $sum: { 
              $cond: [{ $in: ['$finalStatus', ['completed', 'qualified', 'selected']] }, 1, 0] 
            } 
          },
          qualifiedParticipants: { 
            $sum: { 
              $cond: [{ $in: ['$finalStatus', ['qualified', 'selected']] }, 1, 0] 
            } 
          },
          averageScore: { $avg: '$overallScore' },
          highestScore: { $max: '$overallScore' },
          lowestScore: { $min: '$overallScore' },
          scores: { $push: '$overallScore' }
        }
      },
      {
        $project: {
          _id: 0,
          totalParticipants: 1,
          completedParticipants: 1,
          qualifiedParticipants: 1,
          completionRate: { 
            $multiply: [
              { $divide: ['$completedParticipants', { $max: ['$totalParticipants', 1] }] },
              100
            ]
          },
          qualificationRate: {
            $multiply: [
              { $divide: ['$qualifiedParticipants', { $max: ['$completedParticipants', 1] }] },
              100
            ]
          },
          averageScore: { $round: ['$averageScore', 2] },
          highestScore: { $round: ['$highestScore', 2] },
          lowestScore: { $round: ['$lowestScore', 2] }
        }
      }
    ]);
    
    // Get department-wise distribution
    const departmentStats = await AssessmentResult.aggregate([
      { $match: { assessment: mongoose.Types.ObjectId(req.params.assessmentId) } },
      {
        $lookup: {
          from: 'users',
          localField: 'student',
          foreignField: '_id',
          as: 'studentData'
        }
      },
      { $unwind: '$studentData' },
      {
        $group: {
          _id: '$studentData.department',
          count: { $sum: 1 },
          avgScore: { $avg: '$overallScore' }
        }
      },
      {
        $project: {
          department: '$_id',
          count: 1,
          avgScore: { $round: ['$avgScore', 2] }
        }
      }
    ]);
    
    res.json({
      overallStats: stats[0] || {
        totalParticipants: 0,
        completedParticipants: 0,
        qualifiedParticipants: 0,
        completionRate: 0,
        qualificationRate: 0,
        averageScore: 0,
        highestScore: 0,
        lowestScore: 0
      },
      departmentStats: departmentStats
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Download assessment results as CSV
router.get('/assessment/:assessmentId/export', auth, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const results = await AssessmentResult.find({ 
      assessment: req.params.assessmentId 
    })
    .populate('student', 'name studentId email department cgpa')
    .populate('assessment', 'title')
    .sort({ overallScore: -1 });
    
    // Convert to CSV
    const csvHeaders = [
      'Rank', 'Student Name', 'Student ID', 'Department', 'CGPA',
      'Overall Score', 'Status', 'Rounds Completed', 'Rounds Passed',
      'Completion Time', 'Certificate URL'
    ];
    
    const csvRows = results.map((result, index) => [
      index + 1,
      result.student.name,
      result.student.studentId,
      result.student.department,
      result.student.cgpa,
      result.overallScore,
      result.finalStatus,
      result.roundsCompleted,
      result.roundsPassed,
      result.endTime ? result.endTime.toISOString() : 'N/A',
      result.certificateUrl || 'N/A'
    ]);
    
    const csvContent = [
      csvHeaders.join(','),
      ...csvRows.map(row => row.join(','))
    ].join('\n');
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=assessment_results_${req.params.assessmentId}.csv`);
    res.send(csvContent);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get overall statistics for CDC reports
router.get('/stats', auth, async (req, res) => {
  try {
    // Only CDC admins can access overall stats
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }

    // Get total students
    const totalStudents = await User.countDocuments({ role: 'student' });
    
    // Get total active assessments
    const activeAssessments = await AssessmentResult.countDocuments({ 
      finalStatus: { $in: ['not_started', 'in_progress'] } 
    });
    
    // Get total completed submissions
    const completedSubmissions = await AssessmentResult.countDocuments({ 
      finalStatus: { $in: ['completed', 'qualified', 'selected'] } 
    });
    
    // Get average score
    const avgResult = await AssessmentResult.aggregate([
      { 
        $match: { 
          finalStatus: { $in: ['completed', 'qualified', 'selected'] },
          overallScore: { $exists: true, $ne: null }
        } 
      },
      {
        $group: {
          _id: null,
          averageScore: { $avg: '$overallScore' }
        }
      }
    ]);
    
    const averageScore = avgResult.length > 0 ? avgResult[0].averageScore : 0;
    
    // Get passed/failed counts
    const passedCount = await AssessmentResult.countDocuments({ 
      finalStatus: { $in: ['qualified', 'selected'] } 
    });
    
    const failedCount = await AssessmentResult.countDocuments({ 
      finalStatus: 'disqualified' 
    });
    
    // Get malpractice cases (from different model - assuming MonitoringEvent model)
    // This would need to be adjusted based on actual model name
    const mongoose = require('mongoose');
    let malpracticeCases = 0;
    try {
      const MonitoringEvent = require('../models/MonitoringEvent');
      malpracticeCases = await MonitoringEvent.countDocuments({ 
        eventType: 'malpractice',
        severity: { $in: ['high', 'medium'] }
      });
    } catch (err) {
      // If MonitoringEvent model doesn't exist or fails, use 0
      console.warn('Could not fetch malpractice cases:', err.message);
    }
    
    // Get company drives count
    const companyDrives = await require('../models/Company').countDocuments({ 
      status: { $in: ['upcoming', 'ongoing'] } 
    });
    
    res.json({
      totalStudents,
      activeAssessments,
      completedSubmissions,
      averageScore: Math.round(averageScore * 100) / 100, // Round to 2 decimal places
      studentsPassed: passedCount,
      studentsFailed: failedCount,
      malpracticeCases,
      companyDrives
    });
    
  } catch (error) {
    console.error('Error fetching overall stats:', error);
    res.status(500).json({ message: error.message });
  }
});


module.exports = router;