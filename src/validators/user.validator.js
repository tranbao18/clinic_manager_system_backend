import { body, param } from 'express-validator';
export const createUser = [
  body('username').isString().notEmpty(),
  body('password').optional().isString(),
  body('role').optional().isIn(['Admin','Doctor','Nurse','Receptionist','Accountant']),
  body('employee_id').optional().isMongoId()
];

export const updateUser = [
  param('id').isMongoId(),
  body('role').optional().isIn(['Admin','Doctor','Nurse','Receptionist','Accountant']),
  body('employee_id').optional().isMongoId()
];
