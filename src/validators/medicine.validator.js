import { body, param } from 'express-validator';
export const createMedicine = [
  body('name').isString().notEmpty(),
  body('category').isString(),
  body('unit').isString(),
  body('price').isFloat({ gt: 0 })
];

export const updateMedicine = [
  param('id').isMongoId(),
  body('price').optional().isFloat({ gt: 0 })
];
