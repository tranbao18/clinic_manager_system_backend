import mongoose from 'mongoose';
const Schema = mongoose.Schema;

const medicineSchema = new Schema({
  name: String,
  category: String,
  unit: String,
  price: Number,
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
});

export default mongoose.model('Medicine', medicineSchema);
