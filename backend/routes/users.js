import { Router } from 'express';
import jwt from 'jsonwebtoken';

const router = Router();

function auth(req,res,next){
  const token = req.cookies.sb_token;
  if(!token) return res.status(401).json({ error: 'non connecté' });
  try{ req.user = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret'); next(); }
  catch{ return res.status(401).json({ error: 'session invalide' }); }
}

router.get('/', auth, async (req,res)=>{
  const db = req.app.get('db');
  const items = await db.all('SELECT username,email,role,createdAt FROM users ORDER BY datetime(createdAt) DESC');
  res.json({ items });
});

export default router;
