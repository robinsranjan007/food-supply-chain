const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables from parent directory
dotenv.config({ path: path.join(__dirname, '../.env') });

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ MongoDB Connected');
  } catch (error) {
    console.error('❌ MongoDB Connection Error:', error);
    process.exit(1);
  }
};

// User Schema
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  role: String,
  phone: String,
  address: String,
  createdAt: { type: Date, default: Date.now }
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

const User = mongoose.model('User', userSchema);

// Create Central Distributor
const createDistributor = async () => {
  try {
    // Check if distributor already exists
    const existingDistributor = await User.findOne({ role: 'distributor' });

    if (existingDistributor) {
      console.log('');
      console.log('═══════════════════════════════════════');
      console.log('✅ Central Distributor Already Exists!');
      console.log('═══════════════════════════════════════');
      console.log('📧 Username:', existingDistributor.email);
      console.log('👤 Name:    ', existingDistributor.name);
      console.log('🔐 Role:    ', existingDistributor.role);
      console.log('═══════════════════════════════════════');
      console.log('🚀 Login at: http://localhost:5000/login');
      console.log('');
      return;
    }

    // Create distributor with plain password (will be hashed by pre-save hook)
    const distributor = await User.create({
      name: 'Central Distributor',
      email: 'admin@gmail.com',
      password: 'admin123',
      role: 'distributor',
      phone: '+1-555-ADMIN',
      address: 'Central Warehouse, Supply Chain District'
    });

    console.log('');
    console.log('═══════════════════════════════════════');
    console.log('🎉 CENTRAL DISTRIBUTOR CREATED!');
    console.log('═══════════════════════════════════════');
    console.log('📧 Username: admin');
    console.log('🔑 Password: admin123');
    console.log('👤 Name:     Central Distributor');
    console.log('🔐 Role:     Distributor (Central Hub)');
    console.log('═══════════════════════════════════════');
    console.log('🚀 Login at: http://localhost:5000/login');
    console.log('');

  } catch (error) {
    console.error('❌ Error creating distributor:', error);
  } finally {
    await mongoose.connection.close();
    console.log('✅ Database connection closed');
    console.log('');
  }
};

// Run the script
(async () => {
  await connectDB();
  await createDistributor();
})();