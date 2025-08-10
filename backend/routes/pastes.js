import { Router } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const router = Router();

function auth(req,res,next){
  const token = req.cookies.sb_token;
  if(!token) return res.status(401).json({ error: 'non connecté' });
  try{ req.user = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret'); next(); }
  catch{ return res.status(401).json({ error: 'session invalide' }); }
}

function expireToMs(exp){
  if(exp === 'never') return null;
  const map = { '10m': 10*60*1000, '1h': 60*60*1000, '1d': 24*60*60*1000, '1w': 7*24*60*60*1000 };
  return map[exp] ?? null;
}

router.get('/', async (req,res)=>{
  const db = req.app.get('db');
  const { search = '', page = 1, limit = 10 } = req.query;
  const now = Date.now();
  await db.run('DELETE FROM pastes WHERE expiresAt IS NOT NULL AND expiresAt < ?', [now]);
  const off = (Number(page)-1)*Number(limit);
  const like = `%${search}%`;
  const items = await db.all('SELECT * FROM pastes WHERE title LIKE ? ORDER BY datetime(created) DESC LIMIT ? OFFSET ?', [like, Number(limit), off]);
  const total = (await db.get('SELECT COUNT(*) as c FROM pastes WHERE title LIKE ?', [like])).c;
  res.json({ items, total });
});

router.get('/mine', auth, async (req,res)=>{
  const db = req.app.get('db');
  const items = await db.all('SELECT * FROM pastes WHERE user = ? ORDER BY datetime(created) DESC', [req.user.username]);
  res.json({ items });
});


router.get('/:id', async (req,res)=>{
  const db = req.app.get('db');
  const p = await db.get('SELECT * FROM pastes WHERE id=?', [req.params.id]);
  if(!p) return res.status(404).json({ error:'introuvable' });
  await db.run('UPDATE pastes SET views = COALESCE(views,0) + 1 WHERE id=?', [req.params.id]);
  const updated = await db.get('SELECT * FROM pastes WHERE id=?', [req.params.id]);
  res.json(updated);
});
router.post('/', auth, async (req,res)=>{
  const db = req.app.get('db');
  const { title, content, syntax='none', expire='never' } = req.body;
  if(!title || !content) return res.status(400).json({ error:'titre et contenu requis' });
  const id = 'p_' + crypto.randomBytes(6).toString('hex');
  const delta = expireToMs(expire);
  const expiresAt = delta ? (Date.now() + delta) : null;
  await db.run('INSERT INTO pastes(id,title,content,syntax,expire,expiresAt,user,created,comments,views) VALUES(?,?,?,?,?,?,?,?,0,0)',
    [id,title,content,syntax,expire,expiresAt,req.user.username,new Date().toISOString()]);
  res.json({ id });
});

router.put('/:id', auth, async (req,res)=>{
  const db = req.app.get('db');
  const p = await db.get('SELECT * FROM pastes WHERE id=?', [req.params.id]);
  if(!p) return res.status(404).json({ error:'introuvable' });
  if(p.user !== req.user.username) return res.status(403).json({ error:'forbidden' });
  const { title, content, syntax='none', expire='never' } = req.body;
  const delta = (expire===undefined? null : (expireToMs(expire)));
  const expiresAt = delta===null ? p.expiresAt : (delta ? (Date.now()+delta) : null);
  await db.run('UPDATE pastes SET title=?, content=?, syntax=?, expire=?, expiresAt=? WHERE id=?',
    [title||p.title, content||p.content, syntax, expire, expiresAt, req.params.id]);
  res.json({ ok:true });
});

router.delete('/:id', auth, async (req,res)=>{
  const db = req.app.get('db');
  const p = await db.get('SELECT * FROM pastes WHERE id=?', [req.params.id]);
  if(!p) return res.status(404).json({ error:'introuvable' });
  if(p.user !== req.user.username) return res.status(403).json({ error:'forbidden' });
  await db.run('DELETE FROM pastes WHERE id=?', [req.params.id]);
  res.json({ ok:true });
});

export default router;
