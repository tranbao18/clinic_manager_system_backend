import mongoose from 'mongoose';
const Schema = mongoose.Schema;

const appointmentSchema = new Schema({
  patient_id: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
  doctor_id: { type: Schema.Types.ObjectId, ref: 'Employee' },
  appointment_date: Date,
  // appointment_date: {
  //   type: String,
  //   set: v => {
  //     if (!v) return v;
  //     const d = new Date(v);
  //     return d.toISOString().split('T')[0]; // yyyy-mm-dd
  //   }
  // },
  status: { type: String, enum: ['warning','success','error'], default: 'warning' },
  reason: String,
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  }, {
  toJSON: {
    transform: (doc, ret) => {
      const formatDate = (d) => d ? d.toISOString().split('T')[0] : null;
      ret.appointment_date = formatDate(ret.appointment_date);
      // ret.created_at = formatDate(ret.created_at);
      // ret.updated_at = formatDate(ret.updated_at);
      return ret;
    }
  }
});

export default mongoose.model('Appointment', appointmentSchema);
