import pytest
from pathlib import Path
from app.core.exceptions import GenerationValidationError
from app.services.phase2_service import read_local_folder_files


def test_read_local_folder_files_success(tmp_path: Path):
    # Create mock text files
    file1 = tmp_path / "req1.txt"
    file1.write_text("This is requirement 1 content.", encoding="utf-8")

    file2 = tmp_path / "req2.md"
    file2.write_text("This is requirement 2 markdown content.", encoding="utf-8")

    # Create a hidden file (should be skipped)
    hidden_file = tmp_path / ".hidden.txt"
    hidden_file.write_text("Should be skipped", encoding="utf-8")

    # Create a binary file (should be skipped)
    binary_file = tmp_path / "binary.bin"
    binary_file.write_bytes(b"some binary content \x00 with null byte")

    # Call the service method
    results = read_local_folder_files(str(tmp_path))

    # Assertions
    assert len(results) == 2
    # Sorted by name
    assert results[0][0] == "req1.txt"
    assert results[0][1].startswith("file:")
    assert results[0][2] == "This is requirement 1 content."

    assert results[1][0] == "req2.md"
    assert results[1][1].startswith("file:")
    assert results[1][2] == "This is requirement 2 markdown content."


def test_read_local_folder_files_not_dir():
    with pytest.raises(GenerationValidationError) as exc:
        read_local_folder_files("non_existent_folder_path_xyz")
    assert "is not a valid directory or does not exist" in str(exc.value)


def test_read_local_folder_files_empty(tmp_path: Path):
    with pytest.raises(GenerationValidationError) as exc:
        read_local_folder_files(str(tmp_path))
    assert "No readable text or PDF documents found" in str(exc.value)
