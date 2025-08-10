import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const router = Router();

function sign(res, payload){
  const token = jwt.sign(payload, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });
  res.cookie('sb_token', token, { httpOnly:true, sameSite:'lax', secure:false, maxAge:7*24*60*60*1000 });
}

function auth(req,res,next){
  const token = req.cookies.sb_token;
  if(!token) return res.status(401).json({ error: 'non connecté' });
  try{
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    next();
  }catch(e){ return res.status(401).json({ error: 'session invalide' }); }
}

router.post('/register', async (req,res)=>{
  const db = req.app.get('db');
  const { username, email, password } = req.body;
  if(!username || !password || password.length < 6) return res.status(400).json({ error:'données invalides' });
  const hash = await bcrypt.hash(password, 10);
  try{
    await db.run('INSERT INTO users(username,email,pass,role,createdAt) VALUES(?,?,?,?,?)', [username, email||null, hash, 'user', new Date().toISOString()]);
  }catch(e){
    return res.status(400).json({ error:'username déjà pris' });
  }
  sign(res, { username, role:'user' });
  res.json({ ok:true });
});

router.post('/login', async (req,res)=>{
  const db = req.app.get('db');
  const { username, password } = req.body;
  const u = await db.get('SELECT * FROM users WHERE username=?', [username]);
  if(!u) return res.status(400).json({ error:'utilisateur introuvable' });
  const ok = await bcrypt.compare(password, u.pass);
  if(!ok) return res.status(400).json({ error:'mot de passe incorrect' });
  sign(res, { username: u.username, role: u.role });
  res.json({ ok:true });
});

router.post('/logout', (req,res)=>{
  res.clearCookie('sb_token'); res.json({ ok:true });
});

router.get('/me', auth, async (req,res)=>{
  res.json({ username: req.user.username, role: req.user.role });
});

export default router;
