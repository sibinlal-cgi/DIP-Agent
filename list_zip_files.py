import zipfile

zip_path = r"C:\SupriyaCGI\AI_Innovation\DIP Final\domain-intelligence-platform_working 4th ug.zip"

files_to_inspect = [
    "domain-intelligence-platform/frontend/src/app/app.html",
    "domain-intelligence-platform/frontend/src/app/app.ts",
    "domain-intelligence-platform/frontend/src/app/app.scss",
    "domain-intelligence-platform/frontend/src/styles.scss"
]

with zipfile.ZipFile(zip_path, 'r') as zip_ref:
    for fpath in files_to_inspect:
        if fpath in zip_ref.namelist():
            print(f"=== {fpath} ===")
            content = zip_ref.read(fpath).decode('utf-8')
            print(content[:2000]) # Print first 2000 chars
            print("\n" + "="*40 + "\n")
        else:
            print(f"File NOT found in zip: {fpath}")
