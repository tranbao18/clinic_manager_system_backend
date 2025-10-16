import mongoose from 'mongoose';
const Schema = mongoose.Schema;

const historySchema = new Schema({
  khoa: String,
  description: String
}, { _id: false });

const patientSchema = new Schema({
  fullname: String,
  dob: Date,
  gender: String,
  address: String,
  phone: String,
  email: String,
  medical_history: [historySchema],
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
});

export default mongoose.model('Patient', patientSchema);
