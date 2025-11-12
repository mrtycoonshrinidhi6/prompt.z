CI and local checks
===================

This repository contains a lightweight GitHub Actions workflow at `.github/workflows/ci.yml` that runs the following jobs:

- backend: installs Node dependencies for `backend/`, runs TypeScript type-check and Jest tests
- frontend: installs Node dependencies for `frontend/`, runs TypeScript type-check and builds the Next.js app
- model-service: intentionally skipped by default in CI because it requires large native wheels and optional GPU drivers

Running checks locally
----------------------

Backend (from repository root):

```powershell
cd backend
npm ci
npm run type-check
npm test -- --runInBand
```

Frontend (from repository root):

```powershell
cd frontend
npm ci
npm run type-check
npm run build
```

Model-service (heavy; recommended to run locally only):

```powershell
cd model-service
python -m venv .venv
& .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest -q
```

Notes
-----
- The `model-service` includes many native dependencies (torch, faiss, onnxruntime, etc.). Installing these in CI can be slow and require system-level packages or GPUs. Enable model-service checks in CI only if you need full integration tests and have configured runners with appropriate resources.
