"""Delete old backups and keep the newest ones."""

from pathlib import Path


def backups_to_delete(directory: Path, keep: int) -> list[Path]:
    """Return every backup except the `keep` newest ones."""
    newest_first = sorted(
        directory.glob("*.tar.gz"),
        key=lambda path: path.stat().st_mtime,
        reverse=True,
    )
    return newest_first[keep:]


def prune(directory: Path, keep: int) -> None:
    """Delete every backup in `directory` except the `keep` newest ones."""
    for path in backups_to_delete(directory, keep):
        path.unlink()
