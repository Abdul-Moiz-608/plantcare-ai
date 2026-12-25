"""PlantCare AI inference service.

This package marker intentionally imports nothing heavy (no FastAPI, PyTorch
or Transformers) so lightweight modules such as ``app.labels`` and
``app.preprocessing`` can be imported and unit-tested on their own.
"""

__all__ = []
__version__ = "1.0.0"
