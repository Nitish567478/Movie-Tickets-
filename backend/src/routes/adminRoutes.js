import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorizeAdmin from '../middleware/authorizeAdmin.js';
import { getDashboard } from '../controllers/adminController.js';

const router = Router();

router.get('/dashboard', authenticate, authorizeAdmin, getDashboard);

export default router;
