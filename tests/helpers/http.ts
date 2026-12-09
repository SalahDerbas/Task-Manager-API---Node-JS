import request from 'supertest';
import { createApp } from '../../src/app.ts';

// supertest بيبعت requests للـ app مباشرة بدون ما يشغّل سيرفر على بورت
// ≈ $this->getJson('/api/tasks') بـ Laravel
export const api = request(createApp());

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
