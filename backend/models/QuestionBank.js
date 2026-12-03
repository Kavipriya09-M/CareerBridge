// models/QuestionBank.js - Question Bank for CDC assessments
const mongoose = require('mongoose');

const optionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true
  },
  isCorrect: {
    type: Boolean,
    default: false
  }
}, { _id: true });

const codingTestcaseSchema = new mongoose.Schema({
  input: {
    type: String,
    required: true
  },
  expectedOutput: {
    type: String,
    required: true
  },
  isHidden: {
    type: Boolean,
    default: false
  }
}, { _id: true });

const questionSchema = new mongoose.Schema({
  questionText: {
    type: String,
    required: true,
    trim: true
  },
  questionType: {
    type: String,
    enum: ['mcq', 'coding', 'subjective', 'technical', 'aptitude', 'verbal'],
    required: true
  },
  category: {
    type: String,
    enum: ['aptitude', 'technical', 'coding', 'verbal', 'logical', 'quantitative'],
    required: true
  },
  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard'],
    default: 'medium'
  },
  tags: [{
    type: String,
    trim: true
  }],
  options: [optionSchema],  // For MCQ questions
  correctAnswer: {
    type: String,  // For subjective questions
    trim: true
  },
  codingLanguage: {
    type: String,  // For coding questions
    trim: true
  },
  codingTemplate: {
    type: String,  // For coding questions - starter code
    trim: true
  },
  testCases: [codingTestcaseSchema],  // For coding questions
  points: {
    type: Number,
    default: 1
  },
  timeLimit: {
    type: Number,  // Time in seconds for this question
    default: 60
  },
  explanation: {
    type: String,  // Explanation for answer
    trim: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  usageCount: {
    type: Number,
    default: 0
  },
  lastUsed: {
    type: Date
  }
}, { timestamps: true });

// Index for efficient querying
questionSchema.index({ category: 1, difficulty: 1, questionType: 1 });
questionSchema.index({ tags: 1 });
questionSchema.index({ isActive: 1 });

module.exports = mongoose.model('Question', questionSchema);