$models = @(
    "tiny_face_detector_model-weights_manifest.json",
    "tiny_face_detector_model-shard1",
    "face_landmark_68_model-weights_manifest.json",
    "face_landmark_68_model-shard1",
    "face_recognition_model-weights_manifest.json",
    "face_recognition_model-shard1",
    "face_recognition_model-shard2",
    "ssd_mobilenetv1_model-weights_manifest.json",
    "ssd_mobilenetv1_model-shard1",
    "ssd_mobilenetv1_model-shard2"
)

$baseUrl = "https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/"
$dest = "public/models"

if (!(Test-Path $dest)) {
    New-Item -ItemType Directory -Path $dest
}

foreach ($model in $models) {
    $url = $baseUrl + $model
    $out = Join-Path $dest $model
    Write-Host "Downloading $model..."
    Invoke-WebRequest -Uri $url -OutFile $out
}
