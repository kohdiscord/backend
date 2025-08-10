import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import pasteRoutes from './routes/pastes.js';
import usersRoutes from './routes/users.js';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';

dotenv.config({ path: new URL('./.env', import.meta.url).pathname });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: true, credentials: true }));

// DB init (sqlite)
const db = await open({ filename: path.join(__dirname, 'db', 'searchbin.sqlite'), driver: sqlite3.Database });
await db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  pass TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  createdAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pastes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  syntax TEXT,
  expire TEXT,
  expiresAt INTEGER,
  user TEXT NOT NULL,
  created TEXT NOT NULL,
  comments INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0
);
`);

app.set('db', db);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/pastes', pasteRoutes);
app.use('/api/users', usersRoutes);

// Serve frontend
const frontendDir = path.resolve(__dirname, '../frontend');
app.use(express.static(frontendDir));
app.get('*', (req,res)=> res.sendFile(path.join(frontendDir, 'index.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=> console.log('SearchBin running on http://localhost:'+PORT));
