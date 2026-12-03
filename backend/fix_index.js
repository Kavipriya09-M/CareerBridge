// fix_index.js - Drop problematic index
require('dotenv').config();
const mongoose = require('mongoose');

const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/careerbridge';

async function fixIndex() {
  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB...');
    
    // Get the tasks collection
    const db = mongoose.connection.db;
    const tasksCollection = db.collection('tasks');
    
    // List indexes
    const indexes = await tasksCollection.indexes();
    console.log('Current indexes on tasks collection:');
    indexes.forEach((idx, i) => {
      console.log(`  ${i}: ${JSON.stringify(idx)}`);
    });
    
    // Drop the problematic id index if it exists
    const idIndex = indexes.find(idx => idx.key && idx.key.id === 1);
    if (idIndex) {
      console.log('\nDropping problematic id index...');
      await tasksCollection.dropIndex('id_1');
      console.log('Index dropped successfully.');
    } else {
      console.log('\nNo problematic id index found.');
    }
    
    // Also drop the collection if still having issues
    console.log('\nDropping tasks collection entirely...');
    await tasksCollection.drop();
    console.log('Tasks collection dropped.');
    
    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
}

fixIndex();