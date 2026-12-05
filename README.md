# Four-up Photo Print

Make print-ready collage JPEGs from your photos. Start with a simple 2 × 2 layout, or give each photo a full, half, quarter, or eighth of a sheet. The app can pack mixed sizes together and choose the better fit between Digital and Classic.

[Open the app](https://santraxls.github.io/four-up-photo-print/) · [Download the offline ZIP](https://github.com/SantraxLS/four-up-photo-print/releases/latest/download/four-up-photo-print.zip)

![Four-up Photo Print showing a selected photo and the group controls](docs/preview.png)

## Get started

Open the browser version in a current desktop browser. For offline use, the downloadable version needs no installer, build step, or internet connection.

1. Download and **extract** the app ZIP. On Windows, right-click the ZIP and choose **Extract All**.
2. Open **index.html** in Chrome, Edge, Firefox, or Safari. Keep the extracted files together.
3. Use **Add photos** for one print, or drag a folder from File Explorer onto the app for a batch. You can also choose **Open photo folder**.

If you're browsing the source on GitHub, **Code → Download ZIP** also works. Extract it and open **index.html** inside the extracted folder.

## Make a single print

1. Add four photos. Drag them between slots to rearrange them, double-click a photo to see it larger, or click the gray area to clear the selection.
2. Click the size and DPI chip above the preview to change the print size. In the **Gap** row, **Equal frames** puts half the center gap at the outside edges, so a cut down the center divides the gap evenly. **White cross** puts the gap only between photos.
3. Select a photo to rotate it, replace it, or change its fit. Scroll over the selected photo to zoom around the pointer. Drag the photo to pan, or drag its corner handle to another slot. **Reset zoom** returns it to its original scale. You can also use **Fit whole photo** or **Fill and crop** and position the crop with the slider.
4. Choose **Download print JPEG**. The app exports at **300 dpi**.

| Print size | Dimensions |
|---|---|
| Digital, the default | 10.2 × 13.6 cm |
| Classic | 10.2 × 15.3 cm |
| Custom | Enter the width and height in centimeters |

Use **Actual size** in the preview to estimate how big the print will look. For a closer match, open the **Calibrate** chip next to it and measure the on-screen line with a ruler.

## Save and resume

The app autosaves your current workspace, including the photos, in your browser on this device. Reopen it in the same browser and profile to resume. Clearing the app's site data removes that local copy.

Choose **Save project** to download a `.fourup` file with your original photos, edits, print settings, groups, and current view. Use this file as a backup, when moving between computers or browsers, or before replacing an offline copy. In the new copy, choose **Open project** and select the file.

For restored folder projects, Chrome and Edge ask where to save the prints on the first export. Firefox and Safari download the usual ZIP. Keep your `.fourup` file somewhere you control, since it includes copies of the original photos.

## Process a folder

1. **Drop one photo folder** onto the app or open it with the folder picker. Photos in that folder are sorted by capture date by default. Choose **Filename** to sort by name. When capture metadata is missing, the app uses the file's modified time.
2. Use **←** and **→** to browse groups in print view. Use **Add photos** or drop extra files into the app to add them to the batch. The arrow beside **Mismatches** jumps to photos with extra white space in their slot. Empty spots in incomplete groups print white.
3. Use **Print preview** and **Review priorities** above the preview to switch views, or double-click a photo to review it. Press **1** for full, **2** for half, **3** for quarter, or **4** for eighth to assign a priority and advance. Click or drag to assign a priority and stay on the same photo. Quarter is the default. In **Actual size**, dragging a full-page photo reveals the fractional slots. Dragging a fractional photo reveals a **Drop for full page** target above the sheet.
4. Choose **Pack prints**. **Keep photo order** follows the selected **Folder order** across and within prints. Turn it off when using fewer sheets matters more than sequence. The app still chooses Digital or Classic for each print. **Separate mismatches** keeps photos that need extra white space on their own prints and fits them whole.
5. In Chrome or Edge, choose **Export all groups to folder** and allow write access if prompted. In Firefox or Safari, choose **Download all groups as ZIP** and extract it. Both export methods put the same JPEGs in a **Grouped photos** folder and keep your originals intact.

## Photos and browser support

- Supports common image formats, including JPEG, PNG, WebP, and iPhone HEIC/HEIF.
- Folder selection and batch export work in current desktop Chrome, Edge, Firefox, and Safari. If dragging a folder is unavailable, use **Open photo folder**. Direct saving to the original folder depends on browser support.
- Photos are processed on your device. The app reads the selected files and writes the JPEGs you export.
- For a photo lab, select the same Digital or Classic size as the export. For home printing, use actual size or 100% scale.

## Project files

Open `index.html` to run the app locally. `print-layout.js` handles layout and packing, `photo-metadata.js` reads capture dates, `preview-scale.js` handles screen calibration, `project-files.js` handles portable projects, and `autosave.js` stores the local working copy. See [vendor](vendor/README.txt) for offline dependencies and their notices.
