// seed.js - Populate database with demo users and sample data
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Task = require('./models/Task');

const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/careerbridge';

async function seed() {
  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB for seeding...');

    // Clear existing data
    await User.deleteMany({});
    await Task.deleteMany({});
    console.log('Cleared existing users and tasks.');

    // Create CDC admin
    const cdc = new User({
      name: 'CDC Admin',
      email: 'cdc@placementpro.com',
      passwordHash: 'cdc123',
      role: 'cdc',
      department: 'Placement Cell',
      status: 'Active'
    });
    await cdc.save();
    console.log('Created CDC admin: cdc@placementpro.com / cdc123');

    // Create students
    const students = [
      {
        name: 'Kavipriya M', email: 'student@placementpro.com', passwordHash: 'student123',
        role: 'student', studentId: '22CS001', registerNumber: '912222104045',
        department: 'CSE', section: 'B', academicYear: 'III', batch: 'A', cgpa: 8.7
      },
      {
        name: 'Arun Kumar S', email: 'arun@placementpro.com', passwordHash: 'student123',
        role: 'student', studentId: '22CS002', registerNumber: '912222104002',
        department: 'CSE', section: 'A', academicYear: 'III', batch: 'A', cgpa: 8.4
      },
      {
        name: 'Priya R', email: 'priya@placementpro.com', passwordHash: 'student123',
        role: 'student', studentId: '22IT003', registerNumber: '912222106003',
        department: 'IT', section: 'A', academicYear: 'IV', batch: 'A', cgpa: 9.1
      },
      {
        name: 'Deepak M', email: 'deepak@placementpro.com', passwordHash: 'student123',
        role: 'student', studentId: '23AI004', registerNumber: '912223111004',
        department: 'AIML', section: 'C', academicYear: 'II', batch: 'A', cgpa: 8.2
      },
      {
        name: 'Swetha V', email: 'swetha@placementpro.com', passwordHash: 'student123',
        role: 'student', studentId: '22CS005', registerNumber: '912222104005',
        department: 'CSE', section: 'A', academicYear: 'III', batch: 'A', cgpa: 9.0
      }
    ];

    const createdStudents = [];
    for (const s of students) {
      const user = new User(s);
      await user.save();
      createdStudents.push(user);
      console.log(`Created student: ${s.email}`);
    }

    // Create sample tasks with questions
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextWeek = new Date(now);
    nextWeek.setDate(nextWeek.getDate() + 7);

    // Task 1: Aptitude Assessment with mixed question types
    const task1 = new Task({
      title: 'Aptitude Assessment - Round 1',
      type: 'Aptitude Test',
      description: 'Quantitative aptitude test covering arithmetic, algebra, and logical reasoning.',
      duration: '60 Minutes',
      durationMinutes: 60,
      deadline: tomorrow.toISOString().split('T')[0],
      status: 'pending',
      icon: '📝',
      assignedBy: cdc._id,
      assignedTo: createdStudents.filter(s => s.academicYear === 'III').map(s => s._id),
      targetYear: 'III',
      targetDepartment: 'All Departments',
      targetSection: 'All Sections',
      assessmentDate: tomorrow,
      assessmentStartTime: '10:00',
      assessmentEndTime: '11:00',
      monitoringRequired: true,
      questions: [
        {
          questionText: 'If a train travels 360 km in 4 hours, what is its speed in km/hr?',
          questionType: 'mcq',
          options: ['60 km/hr', '80 km/hr', '90 km/hr', '100 km/hr'],
          correctAnswer: '90 km/hr',
          maxScore: 2
        },
        {
          questionText: 'What is the next number in the series: 2, 6, 12, 20, 30, ?',
          questionType: 'mcq',
          options: ['40', '42', '44', '46'],
          correctAnswer: '42',
          maxScore: 2
        },
        {
          questionText: 'A shopkeeper sells an article at 20% profit. If the cost price is ₹500, what is the selling price?',
          questionType: 'mcq',
          options: ['₹550', '₹580', '₹600', '₹620'],
          correctAnswer: '₹600',
          maxScore: 2
        },
        {
          questionText: 'Explain the concept of compound interest with an example.',
          questionType: 'written',
          maxScore: 5,
          answerLength: 'medium'
        },
        {
          questionText: 'Calculate the area of a triangle with base 10cm and height 8cm. Show your calculation steps.',
          questionType: 'written',
          maxScore: 3,
          answerLength: 'short'
        }
      ],
      maxScore: 14
    });
    await task1.save();

    // Task 2: Coding Challenge with mixed question types
    const task2 = new Task({
      title: 'Coding Challenge - Arrays & Strings',
      type: 'Coding Challenge',
      description: 'Programming assessment focusing on array manipulation and string algorithms.',
      duration: '90 Minutes',
      durationMinutes: 90,
      deadline: nextWeek.toISOString().split('T')[0],
      status: 'upcoming',
      icon: '💻',
      assignedBy: cdc._id,
      assignedTo: createdStudents.filter(s => s.academicYear === 'III' && s.department === 'CSE').map(s => s._id),
      targetYear: 'III',
      targetDepartment: 'CSE',
      targetSection: 'All Sections',
      assessmentDate: nextWeek,
      assessmentStartTime: '14:00',
      assessmentEndTime: '15:30',
      monitoringRequired: true,
      questions: [
        {
          questionText: 'Which sorting algorithm has the best average-case time complexity?',
          questionType: 'mcq',
          options: ['Bubble Sort - O(n²)', 'Merge Sort - O(n log n)', 'Selection Sort - O(n²)', 'Insertion Sort - O(n²)'],
          correctAnswer: 'Merge Sort - O(n log n)',
          maxScore: 2
        },
        {
          questionText: 'What is the time complexity of binary search?',
          questionType: 'mcq',
          options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
          correctAnswer: 'O(log n)',
          maxScore: 2
        },
        {
          questionText: 'Write a function to reverse a string in any programming language of your choice.',
          questionType: 'coding',
          maxScore: 5,
          codingInstructions: 'Write a function that takes a string as input and returns its reverse. Include comments explaining your approach.',
          language: 'javascript'
        },
        {
          questionText: 'Explain the difference between pass-by-value and pass-by-reference with examples.',
          questionType: 'written',
          maxScore: 4,
          answerLength: 'medium'
        },
        {
          questionText: 'Which data structure uses FIFO (First In First Out)?',
          questionType: 'mcq',
          options: ['Stack', 'Queue', 'Tree', 'Graph'],
          correctAnswer: 'Queue',
          maxScore: 2
        }
      ],
      maxScore: 15
    });
    await task2.save();

    // Task 3: Technical Quiz
    const task3 = new Task({
      title: 'Technical Quiz - DBMS & OS',
      type: 'Technical Quiz',
      description: 'Database management systems and operating systems fundamentals quiz.',
      duration: '30 Minutes',
      durationMinutes: 30,
      deadline: nextWeek.toISOString().split('T')[0],
      status: 'upcoming',
      icon: '🧠',
      assignedBy: cdc._id,
      assignedTo: createdStudents.filter(s => s.academicYear === 'II').map(s => s._id),
      targetYear: 'II',
      targetDepartment: 'All Departments',
      targetSection: 'All Sections',
      assessmentDate: nextWeek,
      assessmentStartTime: '11:00',
      assessmentEndTime: '11:30',
      monitoringRequired: true,
      questions: [
        {
          questionText: 'Which normal form eliminates transitive dependencies?',
          questionType: 'mcq',
          options: ['1NF', '2NF', '3NF', 'BCNF'],
          correctAnswer: '3NF',
          maxScore: 2
        },
        {
          questionText: 'Which scheduling algorithm is non-preemptive?',
          questionType: 'mcq',
          options: ['Round Robin', 'FCFS', 'SRTF', 'Priority (preemptive)'],
          correctAnswer: 'FCFS',
          maxScore: 2
        },
        {
          questionText: 'SQL command to remove all rows from a table without deleting the table?',
          questionType: 'mcq',
          options: ['DELETE TABLE', 'DROP TABLE', 'TRUNCATE TABLE', 'REMOVE TABLE'],
          correctAnswer: 'TRUNCATE TABLE',
          maxScore: 2
        }
      ],
      maxScore: 6
    });
    await task3.save();

    console.log('\n=== Seed Complete ===');
    console.log('Demo Credentials:');
    console.log('  CDC:     cdc@placementpro.com / cdc123');
    console.log('  Student: student@placementpro.com / student123');
    console.log(`  (+ ${createdStudents.length - 1} more students with password: student123)`);
    console.log(`  ${3} sample tasks created with MCQ questions`);

    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();
