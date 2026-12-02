@echo off
cd /d "%~dp0"
echo Starting ORCHESTRA Interactive Presentation Demo on http://localhost:8501 ...
start "" http://localhost:8501
python -m http.server 8501
