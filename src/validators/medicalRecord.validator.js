import { body, param } from 'express-validator';
export const createMedicalRecord = [
  body('appointment_id').isMongoId(),
  body('patient_id').isMongoId(),
  body('doctor_id').isMongoId(),
  body('diagnosis').isString().notEmpty(),
  body('treatment').optional().isString()
];

export const updateMedicalRecord = [
  param('id').isMongoId(),
  body('diagnosis').optional().isString(),
  body('treatment').optional().isString()
];
