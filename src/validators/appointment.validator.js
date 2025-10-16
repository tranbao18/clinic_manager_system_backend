import { body, param } from 'express-validator';
export const createAppointment = [
  body('patient_id').isMongoId(),
  body('doctor_id').isMongoId(),
  body('appointment_date').isISO8601().toDate(),
  body('status').optional().isIn(['Scheduled','Completed','Cancelled']),
  body('reason').optional().isString()
];

export const updateAppointment = [
  param('id').isMongoId(),
  body('status').optional().isIn(['Scheduled','Completed','Cancelled'])
];
