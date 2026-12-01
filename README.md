# VoxForge — Neural Text-to-Speech SaaS Platform

Full-stack Text-to-Speech platform with **NestJS 11**, **Next.js 16**, **SQLite**, **Developer API Keys**, **Rate Limiting**, **Admin Wallet Top-Up Dashboard**, and **100% Local Models** (**OmniVoice** + **Kokoro ONNX**).

## 1. Clone (with Git LFS Models)
```bash
git lfs install
git clone https://github.com/Ozodbekk1/text-to-speech.git
cd text-to-speech
git lfs pull
```

## 2. Backend Setup (`backend/`)
```bash
cd backend
npm install
cp .env.example .env

# Create Python 3.12 virtualenv for local TTS engines
python3 -m venv .venv
source .venv/bin/activate
pip install torch torchaudio omnivoice soundfile kokoro-onnx onnxruntime num2words transformers huggingface-hub

npm run start:dev
```
- API & Swagger docs: `http://localhost:3000/docs`
- Default admin login: `admin@tts.local` / `Admin123!`

## 3. Frontend Setup (`frontend/`)
```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev -- -p 3001
```
- Open `http://localhost:3001`

## 4. Google OAuth Login (Optional)
1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials) and create an **OAuth 2.0 Client ID** (Web application).
2. Add **Authorized redirect URI**: `http://localhost:3001/api/auth/google/callback`
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `backend/.env` and restart the backend.
