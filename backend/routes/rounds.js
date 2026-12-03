// routes/rounds.js - Round management routes for CDC
const express = require('express');
const router = express.Router();
const Round = require('../models/Round');
const Task = require('../models/Task');
const Question = require('../models/QuestionBank');
const auth = require('../middleware/auth');

// Get all rounds
router.get("/", auth, async (req, res) => {
  try {
    const { assessmentId, status } = req.query;
    let filter = {};
    
    if (assessmentId) filter.assessmentId = assessmentId;
    if (status && status !== 'all') filter.status = status;
    
    const rounds = await Round.find(filter)
      .populate('assessmentId', 'title type description')
      .populate('createdBy', 'name email')
      .populate('questions.question', 'questionText questionType difficulty points')
      .sort({ sequence: 1, createdAt: -1 });
    
    res.json(rounds);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single round
router.get("/", auth, async (req, res) => {
  try {
    const round = await Round.findById(req.params.id)
      .populate('assessmentId', 'title type description')
      .populate('createdBy', 'name email')
      .populate('questions.question', 'questionText questionType category difficulty points options');
    
    if (!round) {
      return res.status(404).json({ message: 'Round not found' });
    }
    
    res.json(round);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new round
router.post("/", auth, async (req, res) => {
  try {
    // Only CDC admins can create rounds
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const roundData = {
      ...req.body,
      createdBy: req.user.id,
      status: 'draft',
      totalQuestions: req.body.questions ? req.body.questions.length : 0,
      totalPoints: req.body.questions ? 
        req.body.questions.reduce((sum, q) => sum + (q.points || 1), 0) : 0
    };
    
    // Validate assessment exists
    if (roundData.assessmentId) {
      const assessment = await Task.findById(roundData.assessmentId);
      if (!assessment) {
        return res.status(404).json({ message: 'Assessment not found' });
      }
    }
    
    const round = new Round(roundData);
    await round.save();
    
    // Populate for response
    await round.populate('assessmentId', 'title');
    
    res.status(201).json(round);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update round
router.put("/", auth, async (req, res) => {
  try {
    const round = await Round.findById(req.params.id);
    if (!round) {
      return res.status(404).json({ message: 'Round not found' });
    }
    
    // Only CDC admins or creator can update
    if (req.user.role !== 'cdc' && round.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Update questions if provided
    if (req.body.questions) {
      req.body.totalQuestions = req.body.questions.length;
      req.body.totalPoints = req.body.questions.reduce((sum, q) => sum + (q.points || 1), 0);
    }
    
    Object.assign(round, req.body);
    await round.save();
    
    res.json(round);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete round
router.delete("/", auth, async (req, res) => {
  try {
    const round = await Round.findById(req.params.id);
    if (!round) {
      return res.status(404).json({ message: 'Round not found' });
    }
    
    // Only CDC admins can delete
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    await round.deleteOne();
    res.json({ message: 'Round deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add question to round
router.post("/", auth, async (req, res) => {
  try {
    const round = await Round.findById(req.params.id);
    if (!round) {
      return res.status(404).json({ message: 'Round not found' });
    }
    
    // Only CDC admins or creator can modify
    if (req.user.role !== 'cdc' && round.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const { questionId, points = 1, sequence } = req.body;
    
    // Check if question exists
    const question = await Question.findById(questionId);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }
    
    // Check if question already in round
    const existingQuestion = round.questions.find(q => q.question.toString() === questionId);
    if (existingQuestion) {
      return res.status(400).json({ message: 'Question already in round' });
    }
    
    const questionData = {
      question: questionId,
      points: points,
      sequence: sequence || round.questions.length + 1
    };
    
    round.questions.push(questionData);
    round.totalQuestions += 1;
    round.totalPoints += points;
    
    await round.save();
    
    // Increment question usage
    question.usageCount += 1;
    question.lastUsed = new Date();
    await question.save();
    
    res.json({
      message: 'Question added to round',
      round: round,
      addedQuestion: questionData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Remove question from round
router.delete("/", auth, async (req, res) => {
  try {
    const round = await Round.findById(req.params.id);
    if (!round) {
      return res.status(404).json({ message: 'Round not found' });
    }
    
    // Only CDC admins or creator can modify
    if (req.user.role !== 'cdc' && round.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const questionIndex = round.questions.findIndex(
      q => q.question.toString() === req.params.questionId
    );
    
    if (questionIndex === -1) {
      return res.status(404).json({ message: 'Question not found in round' });
    }
    
    const removedQuestion = round.questions[questionIndex];
    round.questions.splice(questionIndex, 1);
    round.totalQuestions -= 1;
    round.totalPoints -= removedQuestion.points;
    
    await round.save();
    
    res.json({
      message: 'Question removed from round',
      removedQuestion: removedQuestion
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update round status
router.put("/", auth, async (req, res) => {
  try {
    const round = await Round.findById(req.params.id);
    if (!round) {
      return res.status(404).json({ message: 'Round not found' });
    }
    
    // Only CDC admins can update status
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const { status } = req.body;
    if (!['draft', 'scheduled', 'active', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    
    round.status = status;
    
    // If activating round, validate it has questions
    if (status === 'active' && round.totalQuestions === 0) {
      return res.status(400).json({ message: 'Cannot activate round with no questions' });
    }
    
    await round.save();
    
    res.json({
      message: `Round status updated to ${status}`,
      round: round
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get round statistics
router.get("/", auth, async (req, res) => {
  try {
    const round = await Round.findById(req.params.id)
      .populate('questions.question', 'category difficulty questionType');
    
    if (!round) {
      return res.status(404).json({ message: 'Round not found' });
    }
    
    const stats = {
      totalQuestions: round.totalQuestions,
      totalPoints: round.totalPoints,
      averagePointsPerQuestion: round.totalQuestions > 0 
        ? (round.totalPoints / round.totalQuestions).toFixed(2) 
        : 0,
      passingScore: round.passingScore,
      duration: round.duration,
      
      // Category distribution
      categoryDistribution: {},
      difficultyDistribution: { easy: 0, medium: 0, hard: 0 },
      typeDistribution: {},
      
      // Question analysis
      mcqCount: 0,
      codingCount: 0,
      subjectiveCount: 0,
      technicalCount: 0
    };
    
    // Analyze questions
    round.questions.forEach(q => {
      const question = q.question;
      if (question) {
        // Category
        if (question.category) {
          stats.categoryDistribution[question.category] = 
            (stats.categoryDistribution[question.category] || 0) + 1;
        }
        
        // Difficulty
        if (question.difficulty) {
          stats.difficultyDistribution[question.difficulty] = 
            (stats.difficultyDistribution[question.difficulty] || 0) + 1;
        }
        
        // Question type
        if (question.questionType) {
          stats.typeDistribution[question.questionType] = 
            (stats.typeDistribution[question.questionType] || 0) + 1;
          
          // Count specific types
          if (question.questionType === 'mcq') stats.mcqCount++;
          if (question.questionType === 'coding') stats.codingCount++;
          if (question.questionType === 'subjective') stats.subjectiveCount++;
          if (question.questionType === 'technical') stats.technicalCount++;
        }
      }
    });
    
    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get rounds by assessment
router.get("/", auth, async (req, res) => {
  try {
    const rounds = await Round.find({ assessmentId: req.params.assessmentId })
      .populate('questions.question', 'questionText questionType')
      .sort({ sequence: 1 });
    
    if (rounds.length === 0) {
      return res.status(404).json({ message: 'No rounds found for this assessment' });
    }
    
    res.json(rounds);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get active rounds
router.get("/", auth, async (req, res) => {
  try {
    const now = new Date();
    
    const activeRounds = await Round.find({
      status: 'active',
      startDate: { $lte: now },
      endDate: { $gte: now }
    })
    .populate('assessmentId', 'title type')
    .populate('createdBy', 'name')
    .sort({ startDate: 1 });
    
    res.json(activeRounds);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get upcoming rounds
router.get("/", auth, async (req, res) => {
  try {
    const now = new Date();
    
    const upcomingRounds = await Round.find({
      status: { $in: ['draft', 'scheduled'] },
      startDate: { $gt: now }
    })
    .populate('assessmentId', 'title type')
    .populate('createdBy', 'name')
    .sort({ startDate: 1 })
    .limit(20);
    
    res.json(upcomingRounds);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get round sequence for assessment
router.get("/", auth, async (req, res) => {
  try {
    const rounds = await Round.find({ 
      assessmentId: req.params.assessmentId,
      status: { $in: ['scheduled', 'active'] }
    })
    .sort({ sequence: 1 })
    .select('name roundType sequence duration startDate endDate status');
    
    const sequence = rounds.map(round => ({
      id: round._id,
      name: round.name,
      type: round.roundType,
      sequence: round.sequence,
      duration: round.duration,
      startDate: round.startDate,
      endDate: round.endDate,
      status: round.status
    }));
    
    res.json(sequence);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

