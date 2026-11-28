# GitHub Pages deployment

This repository deploys a **static UI preview** to GitHub Pages. The ASP.NET Core API and SQL Server are not hosted by GitHub Pages.

## One-time repository setup

1. Open this repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Save the setting.

The workflow cannot create the initial Pages site itself because the repository-scoped GitHub Actions token does not have repository-administration permission to enable Pages.

## Deploy

After enabling Pages, open **Actions → Deploy Identity Preview to GitHub Pages → Run workflow**, choose the \`main\` branch, and run it. Future pushes to \`main\` deploy automatically.

Expected preview URL:

https://gautam-vatsam.github.io/dotnet-identity-rbac-react/

## Preview vs. backend

The Pages build sets \`VITE_STATIC_DEMO=true\`. It shows sample users, sample roles and a local-only editable permission matrix. It does not authenticate users, change the SQL permission catalog, create sessions or call the API.

Run the ASP.NET Core API and React development server locally to exercise the live backend. Production use still needs a trusted OIDC provider, persistent Data Protection keys, migrations, tenant isolation and security testing.
