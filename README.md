# Honda i-MID Wallpaper Formatter

A lightweight, 100% client-side web tool that resizes, crops, and compresses images so they import cleanly onto the **i-MID** (intelligent Multi-Information Display) screen found in 9th-generation (**Mk9**) Honda Civics and other early-to-mid 2010s Honda & Acura vehicles.

## Compatible Vehicles

Any Honda or Acura equipped with an upper colour **i-MID** (or compatible Display Audio wallpaper import) accepting USB `.jpg` / `.bmp` wallpapers up to 2 MB:

| Vehicle | Generation / Years | Display Notes & Recommended Preset |
| :--- | :--- | :--- |
| **Honda Civic** *(Hatchback, Tourer, Saloon/Sedan, Coupe & FK2 Type R)* | Mk9 / 9th Gen (2012–2017) | 5" i-MID — **`960 × 468`** (2× native) or **`840 × 468`** |
| **Honda CR-V** | Mk4 / 4th Gen (2012–2016) | 5" upper colour i-MID — **`960 × 468`** or **`840 × 468`** |
| **Honda Accord** | 9th Gen (2013–2017) | 8" upper i-MID — **`1680 × 936`** or **`840 × 468`** |
| **Honda Crosstour** | Facelift (2013–2015) | 8" upper i-MID — **`1680 × 936`** or **`840 × 468`** |
| **Honda Odyssey** | 4th Gen (2014–2017) | Upper i-MID screen — **`1680 × 936`** or **`840 × 468`** |
| **Honda Jazz / Fit & HR-V (Vezel)** | 2015–2018 (select trims) | Clock / Wallpaper USB import — **`840 × 468`** or **`1920 × 936`** |
| **Acura ILX & RDX** | 2013–2015 (non-nav trims) | Shares Honda 5" upper multi-information display — **`960 × 468`** |

## Features

- **Exact i-MID Resolution Presets**
  - `960 × 468 px` — Crisp 2× multiple of the physical `480 × 234` 5" i-MID LCD panel *(Civic / CR-V Recommended)*
  - `840 × 468 px` — Universal ~16:9 community preset across 5" and 8" i-MID units
  - `480 × 234 px` — 1:1 native 5" LCD panel resolution for instant loading
  - `1680 × 936 px` — High-res 2× preset tailored for 8" upper i-MID screens *(Accord / Odyssey)*
  - `1920 × 936 px` — Official maximum allowed before triggering *"File too large"* errors
- **Automatic Compatibility & Compression**
  - Converts JPG, PNG, WebP, GIF, or AVIF files into **Standard Baseline JPEG (`.jpg`)** or **24-bit Bitmap (`.bmp`)**
  - Strips EXIF metadata and non-sRGB profiles that often cause i-MID import failures
  - Automatically tunes JPEG quality if needed to stay under your target file size (well below Honda's strict **2 MB** cap)
- **Interactive Framing & HUD Preview**
  - Choose between **Fill & Crop** (with interactive drag-to-pan & zoom), **Fit + Blur Bars**, **Fit + Black Bars**, or **Stretch**
  - Toggleable **HUD / Clock Guide** to check how the i-MID status bar and clock sit over your photo (never baked into the exported image)
- **100% Private & Zero Dependencies**
  - Runs completely locally in the browser using native HTML5 Canvas — images are never uploaded to a server

## Usage

### Run Locally
Simply open `index.html` in any modern desktop or mobile web browser.

### Host on GitHub Pages
1. Push this repository to GitHub (Public repository for free GitHub Pages hosting).
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch** → select `main` and `/ (root)` → click **Save**.

## Importing onto the i-MID via USB

1. Format a USB flash drive as **FAT32** (*NTFS and exFAT are not supported by the head unit*).
2. Place the downloaded `.jpg` or `.bmp` file directly into the **root directory** of the USB stick (not inside any folder).
3. Plug the USB stick into the car's USB port and press **MENU** on the steering wheel or dash.
4. Navigate to **Customize Settings → Display Setup → Import Wallpaper** (or **Settings → Clock/Wallpaper**) and save the image to an open slot.
5. Select the wallpaper, then press the steering-wheel **i (INFO)** button to cycle through display screens until the wallpaper screen is active.

## Credits & Development

Developed with the assistance of **Gemini 4 Carbon**.

## License

Released under the [MIT License](./LICENSE).

---

*Disclaimer: Unofficial open-source community utility. Not affiliated with, sponsored by, or endorsed by Honda Motor Co., Ltd. "Honda", "Acura", "Civic", "CR-V", "Accord", "Odyssey", "Jazz", "Fit", "HR-V", and "i-MID" are trademarks of Honda Motor Co., Ltd., used solely to describe vehicle compatibility.*
