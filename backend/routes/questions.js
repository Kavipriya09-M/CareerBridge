// routes/questions.js - Question management routes for CDC
const express = require('express');
const router = express.Router();
const Question = require('../models/QuestionBank');
const auth = require('../middleware/auth');

// Get all questions (with filtering)
router.get("/", auth, async (req, res) => {
  try {
    const { 
      category, 
      difficulty, 
      questionType, 
      tags,
      search,
      page = 1,
      limit = 20
    } = req.query;
    
    let filter = { isActive: true };
    let sort = { createdAt: -1 };
    
    if (category && category !== 'all') filter.category = category;
    if (difficulty && difficulty !== 'all') filter.difficulty = difficulty;
    if (questionType && questionType !== 'all') filter.questionType = questionType;
    
    if (tags) {
      const tagArray = tags.split(',').map(tag => tag.trim());
      filter.tags = { $in: tagArray };
    }
    
    if (search) {
      filter.$or = [
        { questionText: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Only CDC admins can see inactive questions
    if (req.user.role !== 'cdc') {
      filter.isActive = true;
    } else if (req.query.showInactive === 'true') {
      delete filter.isActive;
    }
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [questions, total] = await Promise.all([
      Question.find(filter)
        .populate('createdBy', 'name email')
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit)),
      Question.countDocuments(filter)
    ]);
    
    res.json({
      questions,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single question
router.get("/", auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id)
      .populate('createdBy', 'name email');
    
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }
    
    // Only CDC admins or creator can see inactive questions
    if (!question.isActive && req.user.role !== 'cdc' && question.createdBy._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied to inactive question' });
    }
    
    res.json(question);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new question
router.post("/", auth, async (req, res) => {
  try {
    // Only CDC admins can create questions
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const questionData = {
      ...req.body,
      createdBy: req.user.id,
      isActive: true,
      usageCount: 0
    };
    
    // Validate question based on type
    if (questionData.questionType === 'mcq') {
      if (!questionData.options || questionData.options.length < 2) {
        return res.status(400).json({ message: 'MCQ questions require at least 2 options' });
      }
      
      const correctOptions = questionData.options.filter(opt => opt.isCorrect);
      if (correctOptions.length === 0) {
        return res.status(400).json({ message: 'At least one option must be marked as correct' });
      }
    }
    
    if (questionData.questionType === 'coding') {
      if (!questionData.codingLanguage) {
        return res.status(400).json({ message: 'Coding questions require a programming language' });
      }
      
      if (!questionData.testCases || questionData.testCases.length === 0) {
        return res.status(400).json({ message: 'Coding questions require at least one test case' });
      }
    }
    
    const question = new Question(questionData);
    await question.save();
    
    res.status(201).json(question);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update question
router.put("/", auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }
    
    // Only CDC admins or creator can update
    if (req.user.role !== 'cdc' && question.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    Object.assign(question, req.body);
    await question.save();
    
    res.json(question);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete question (soft delete)
router.delete("/", auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }
    
    // Only CDC admins can delete
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    question.isActive = false;
    await question.save();
    
    res.json({ message: 'Question deactivated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Bulk import questions
router.post("/", auth, async (req, res) => {
  try {
    // Only CDC admins can bulk import
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const questions = req.body.questions;
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ message: 'No questions provided for import' });
    }
    
    // Limit batch size
    if (questions.length > 100) {
      return res.status(400).json({ message: 'Batch size too large. Maximum 100 questions per import.' });
    }
    
    const validatedQuestions = questions.map(q => ({
      ...q,
      createdBy: req.user.id,
      isActive: true,
      usageCount: 0
    }));
    
    const result = await Question.insertMany(validatedQuestions);
    
    res.status(201).json({
      message: `${result.length} questions imported successfully`,
      importedCount: result.length
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get question statistics
router.get("/", auth, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const stats = await Question.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalQuestions: { $sum: 1 },
          totalCategories: { $addToSet: '$category' },
          totalByCategory: { $push: '$category' },
          totalByDifficulty: { $push: '$difficulty' },
          totalByType: { $push: '$questionType' },
          totalUsage: { $sum: '$usageCount' }
        }
      },
      {
        $project: {
          _id: 0,
          totalQuestions: 1,
          categoryCount: { $size: '$totalCategories' },
          categoryDistribution: {
            $reduce: {
              input: '$totalByCategory',
              initialValue: {},
              in: {
                $mergeObjects: [
                  '$$value',
                  { [$$this]: { $add: [ { $ifNull: [ `$$value.${$$this}`, 0 ] }, 1 ] } }
                ]
              }
            }
          },
          difficultyDistribution: {
            $reduce: {
              input: '$totalByDifficulty',
              initialValue: { easy: 0, medium: 0, hard: 0 },
              in: {
                $mergeObjects: [
                  '$$value',
                  { [$$this]: { $add: [ { $ifNull: [ `$$value.${$$this}`, 0 ] }, 1 ] } }
                ]
              }
            }
          },
          typeDistribution: {
            $reduce: {
              input: '$totalByType',
              initialValue: {},
              in: {
                $mergeObjects: [
                  '$$value',
                  { [$$this]: { $add: [ { $ifNull: [ `$$value.${$$this}`, 0 ] }, 1 ] } }
                ]
              }
            }
          },
          totalUsage: 1
        }
      }
    ]);
    
    res.json(stats[0] || {
      totalQuestions: 0,
      categoryCount: 0,
      categoryDistribution: {},
      difficultyDistribution: { easy: 0, medium: 0, hard: 0 },
      typeDistribution: {},
      totalUsage: 0
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get questions by tags
router.get("/", auth, async (req, res) => {
  try {
    const questions = await Question.find({
      tags: req.params.tag,
      isActive: true
    })
    .populate('createdBy', 'name')
    .sort({ usageCount: -1 })
    .limit(50);
    
    res.json(questions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get available tags
router.get("/", auth, async (req, res) => {
  try {
    const tags = await Question.distinct('tags', { isActive: true });
    const tagCounts = await Promise.all(
      tags.map(async tag => {
        const count = await Question.countDocuments({ tags: tag, isActive: true });
        return { tag, count };
      })
    );
    
    tagCounts.sort((a, b) => b.count - a.count);
    
    res.json(tagCounts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get random questions for assessment
router.get("/", auth, async (req, res) => {
  try {
    const { 
      category, 
      difficulty, 
      count = 10,
      exclude = []
    } = req.query;
    
    let filter = { isActive: true };
    
    if (category && category !== 'all') filter.category = category;
    if (difficulty && difficulty !== 'all') filter.difficulty = difficulty;
    
    // Exclude already used questions
    if (exclude.length > 0) {
      const excludeIds = exclude.split(',').map(id => id.trim());
      filter._id = { $nin: excludeIds };
    }
    
    const questions = await Question.aggregate([
      { $match: filter },
      { $sample: { size: parseInt(count) } }
    ]);
    
    res.json(questions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Increment usage count
router.post("/", auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }
    
    question.usageCount += 1;
    question.lastUsed = new Date();
    await question.save();
    
    res.json({ 
      message: 'Usage count updated',
      usageCount: question.usageCount 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
