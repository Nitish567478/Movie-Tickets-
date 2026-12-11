import { Router } from 'express';
import { register, login, getCurrentUser } from '../controllers/authController.js';
import validateRequest from '../middleware/validateRequest.js';
import authenticate from '../middleware/authenticate.js';
import { registerSchema, loginSchema } from '../validators/authSchemas.js';

const router = Router();

router.post('/register', validateRequest(registerSchema), register);
router.post('/login', validateRequest(loginSchema), login);
router.get('/me', authenticate, getCurrentUser);

export default router;
