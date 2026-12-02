"""Native evidence belongs in an explicitly selected private state directory."""
import os
from pathlib import Path


def report_path(name):
    supplied=os.environ.get('OPEN_FOTO_RAW_RESEARCH_STATE')
    if not supplied:raise RuntimeError('Set OPEN_FOTO_RAW_RESEARCH_STATE to a new private directory outside Git and C:\\Media.')
    state=Path(supplied).resolve()
    repository=Path(__file__).resolve().parents[4]
    media=Path(r'C:\Media').resolve()
    if state==repository or repository in state.parents or state==media or media in state.parents:
        raise RuntimeError('Research evidence must stay outside the repository and media tree.')
    state.mkdir(parents=True,exist_ok=True)
    target=(state/name).resolve()
    if target.parent!=state:raise RuntimeError('Evidence target escapes private state.')
    if target.exists():raise FileExistsError('Existing evidence preserved; select a new private state directory.')
    return target
