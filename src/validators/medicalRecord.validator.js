import { body, param } from 'express-validator';

export default class MedicalRecordValidator {
  static createMedicalRecord() {
    return [
      body('appointment_id').isMongoId(),
      body('patient_id').isMongoId(),
      body('doctor_id').isMongoId(),
      body('diagnosis').isString().notEmpty(),
      body('treatment').optional().isString()
    ];
  }

  static updateMedicalRecord() {
    return [
      param('id').isMongoId(),
      body('diagnosis').optional().isString(),
      body('treatment').optional().isString()
    ];
  }
}