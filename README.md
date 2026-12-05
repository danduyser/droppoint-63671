# DropPoint v0.3.3
Mobile-first unofficial Apex companion. The hosted app automatically selects the active map using Apex Legends Status; manual selection is available when the API is unavailable. Legend and POI preferences are stored locally. Composition recommendations use a partially validated patch-informed ledger and curated heuristics, not live meta rankings.

## Deployment
GitHub main deploys to Netlify. The build configuration copies static assets to public/ and bundles the map-rotation function separately. Set APEX_API_KEY as a secret with Functions scope in the production context and redeploy. No credentials belong in source control.
