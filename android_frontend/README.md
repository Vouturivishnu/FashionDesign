# 3D Fashion — React Native Android Frontend (`android_frontend`)

Cross-platform React Native (Expo SDK 58) Android application built to share the exact same **PHP + SQL** (`:8765`) and **FASHN VTON v1.5** (`:8766`) backends and **Three.js 3D Studio** (`:8000/?embed3d=1`) used by `web_frontend/`.

## Modules Included
1. **Dual-Role Auth** (`User / Designer` & `Tailor Workshop →`) synced with `/api/auth/*` and `/api/tailor/auth/*`
2. **Home Hub**: Starter garment blocks, Cloud SQL saved 3D designs, and Tailor Order Status & Designing History
3. **3D Clothing Studio**: Embedded Three.js WebGL garment configurator (`?embed3d=1`) with native controls for garments, 12 PBR fabrics, zone colors, dynamic `₹` INR pricing, **Save to SQL**, and **3D Snapshot → FASHN VTON**
4. **Virtual Try-On Studio**: Direct integration with `FASHN VTON v1.5` (`:8766`) supporting camera/gallery uploads, **3D Capture**, `Pose/Mask` preprocessing, `Instant HD (~5s)`, and `Fast AI Diffusion`
5. **CIE L\*a\*b\* Colour Advisor**: Camera/gallery skin-tone colorimetry (`ITA°`, undertone, season) with one-tap **Apply 3D**
6. **Bespoke Tailor Dispatch & Workshop Portal**: Live tailor directory (including newly registered tailors), measurements (`cm`), INR pricing breakdown, and real-time order stage updates

## Run on Android / Emulator
1. Keep the shared backends running from the workspace root:
   - PHP + SQL: `cd backend; C:\xampp\php\php.exe -S 0.0.0.0:8765 router.php`
   - FASHN VTON v1.5: `python -u backend/run_fashn_vton.py`
   - 3D WebGL Studio: `cd web_frontend; npx vite --port 8000 --host 0.0.0.0`
2. Start Expo in `android_frontend`:
   ```bash
   cd android_frontend
   npx expo start --android
   ```
   - On Android Emulator, default host `10.0.2.2` connects automatically.
   - On a physical Android phone over Wi-Fi (or Expo Go), tap **Server** in the top bar and select your PC's LAN IP (e.g. `192.168.1.16`).
