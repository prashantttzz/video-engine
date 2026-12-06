#!/usr/bin/env bash
# Narration for an episode with the cloned voice, on the GPU (owner's choice), CPU fallback. usage: pipeline/local/voice.sh <ep>
set -euo pipefail
cd "$(dirname "$0")/../.."
ep="$1"
exec sg render -c "HSA_OVERRIDE_GFX_VERSION=10.3.0 HF_HOME=$PWD/models/hf models/chatterbox/venv-rocm/bin/python pipeline/local/voice_clone.py shorts/$ep/script.txt shorts/$ep/voice_orig.wav"
