import { body, param } from 'express-validator';
export const createEmployee = [
  body('fullname').isString().notEmpty(),
  body('dob').isISO8601().toDate(),
  body('gender').isIn(['Male','Female']),
  body('phone').optional().isMobilePhone(),
  body('email').optional().isEmail(),
  body('position').isString().notEmpty()
];

export const updateEmployee = [
  param('id').isMongoId(),
  body('phone').optional().isMobilePhone(),
  body('email').optional().isEmail(),
  body('position').optional().isString()
];
