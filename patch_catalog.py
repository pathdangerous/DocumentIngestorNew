import json
from pathlib import Path

def main():
    root = Path(__file__).resolve().parent
    mapping = {
        "@replit/vite-plugin-cartographer": "^0.5.21",
        "@replit/vite-plugin-dev-banner": "^0.1.1",
        "@replit/vite-plugin-runtime-error-modal": "^0.0.6",
        "@tailwindcss/vite": "^4.1.14",
        "@tanstack/react-query": "^5.90.21",
        "@types/node": "^25.3.3",
        "@types/react": "^19.2.0",
        "@types/react-dom": "^19.2.0",
        "@vitejs/plugin-react": "^5.0.4",
        "class-variance-authority": "^0.7.1",
        "clsx": "^2.1.1",
        "drizzle-orm": "^0.45.2",
        "framer-motion": "^12.23.24",
        "lucide-react": "^0.545.0",
        "react": "19.1.0",
        "react-dom": "19.1.0",
        "tailwind-merge": "^3.3.1",
        "tailwindcss": "^4.1.14",
        "tsx": "^4.22.4",
        "vite": "^7.3.2",
        "wouter": "^3.3.5",
        "zod": "3.25.76"
    }
    files = [
        "artifacts/api-server/package.json",
        "artifacts/macro-console/package.json",
        "artifacts/mockup-sandbox/package.json",
        "lib/api-client-react/package.json",
        "lib/api-zod/package.json",
        "lib/db/package.json",
        "scripts/package.json"
    ]
    changed = []
    for rel in files:
        path = root / rel
        data = json.loads(path.read_text(encoding="utf-8"))
        mod = False
        for section in ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]:
            if section not in data or not isinstance(data[section], dict):
                continue
            for pkg, version in list(data[section].items()):
                if isinstance(version, str) and version.strip() == "catalog:":
                    if pkg not in mapping:
                        raise ValueError(f"Missing mapping for {pkg} in {rel}")
                    data[section][pkg] = mapping[pkg]
                    mod = True
        if mod:
            path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            changed.append(rel)
    print("changed", changed)

if __name__ == "__main__":
    main()
