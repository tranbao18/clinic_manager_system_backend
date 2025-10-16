import { body, param } from 'express-validator';
export const createPatient = [
  body('fullname').isString().notEmpty(),
  body('dob').isISO8601().toDate(),
  body('gender').isIn(['Male','Female']),
  body('phone').optional().isMobilePhone(),
  body('email').optional().isEmail()
];

export const updatePatient = [
  param('id').isMongoId(),
  body('fullname').optional().isString(),
  body('dob').optional().isISO8601().toDate(),
  body('gender').optional().isIn(['Male','Female']),
  body('phone').optional().isMobilePhone(),
  body('email').optional().isEmail()
];
