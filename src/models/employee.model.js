import mongoose from 'mongoose';
const { Schema } = mongoose;

const employeeSchema = new Schema({
  first_name: { type: String, required: true },
  last_name: { type: String },
  email: { type: String },
  phone: { type: String },
  position: { type: String },
  department: { type: String },
  shift_schedule: { type: Schema.Types.Mixed }, // keep as mixed
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
});

export default mongoose.models.Employee || mongoose.model('Employee', employeeSchema);