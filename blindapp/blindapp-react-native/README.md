# BlindApp React Native

An Expo-based React Native application that mirrors the concept of the Kotlin BlindApp: a menu lets the user select a detection mode, then uses the camera and on-device AI (TensorFlow.js) to perform analysis.

## Modes
- Objects: Uses COCO-SSD to detect common objects.
- Colors: Computes average RGB color of the captured frame.
- Text: Placeholder (integrate OCR via cloud API or on-device library).

## Requirements
- Node.js LTS
- `npm` or `yarn`
- Xcode (iOS) and/or Android SDK for native runs

## Setup
```bash
cd blindapp-react-native
npm install
npm run start
```
Press `i` or `a` in Expo CLI for iOS/Android.

## Adding OCR
You can integrate OCR by calling a backend API (e.g., Google Cloud Vision) after capture. Replace the placeholder in `Detector.tsx` inside the `text` mode branch.

## Performance Notes
Current implementation captures a still image and processes it. For real-time detection, subscribe to preview frame streams using a library like `react-native-vision-camera` (bare workflow) and adapt the tensor conversion pipeline.

## Next Steps
1. Implement OCR pathway.
2. Add voice feedback for detected objects (use Expo Speech).
3. Optimize tensor creation (avoid repeated decode).
4. Add bounding box overlay for objects.

## Troubleshooting
### EMFILE: too many open files
Install Watchman (improves Metro file watching) and raise file descriptor limit.
```bash
brew install watchman
ulimit -n 10000
```
Then restart: `npm start`.
For persistent macOS limits you can also add to `/etc/sysctl.conf` (optional):
```bash
sudo sysctl -w kern.maxfiles=65536
sudo sysctl -w kern.maxfilesperproc=65536
```
### Version Warnings
If Expo suggests different versions, update `react-native` and `typescript` in `package.json` then run `npm install`.
