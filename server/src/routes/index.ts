import { Router } from 'express';
import healthRoutes from './health.routes.js';
import transcribeRoutes from './transcribe.routes.js';

const apiRouter = Router();

apiRouter.use('/', healthRoutes);
apiRouter.use('/transcribe', transcribeRoutes);

export default apiRouter;
