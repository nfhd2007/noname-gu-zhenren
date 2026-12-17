# 用量产层立绘合成：家族主体（白底 PNG）+ 统一底图 → 800x1066 JPG
# 用法（在仓库根目录）：powershell.exe -NoProfile -File art/compose.ps1
# 必须用 Windows PowerShell 5.1 跑：pwsh 7 里 System.Drawing 的类型转发会让 Add-Type 编译失败。
# 依赖 Windows 自带的 System.Drawing，不需要装任何东西。

Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$art = Join-Path $root 'art'
$srcDir = Join-Path $art 'src'
$framePath = Join-Path $art 'frame.png'
$manifestPath = Join-Path $art 'manifest.json'

$out = $env:GU_OUT
if (-not $out) { $out = 'C:\Users\LENOVO\AppData\Local\Programs\noname\resources\app\extension\蛊真人' }

if (-not (Test-Path $manifestPath)) { throw "缺少 $manifestPath，先跑 node src/build.mjs" }
if (-not (Test-Path $framePath)) { throw "缺少 $framePath" }

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class GuArt
{
    // 把白底主体去背、调色、缩放后叠到底图上，输出 JPG
    public static void Compose(string framePath, string bodyPath, string outPath, string hex, int seed)
    {
        Color palette = ColorTranslator.FromHtml(hex);
        using (var frameSrc = new Bitmap(framePath))
        using (var canvas = new Bitmap(800, 1066, PixelFormat.Format24bppRgb))
        using (var g = Graphics.FromImage(canvas))
        {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.DrawImage(frameSrc, 0, 0, 800, 1066);

            using (var bodySrc = new Bitmap(bodyPath))
            {
                // 按长边缩放到画布内
                float scale = 0.74f + (seed % 7) * 0.03f;
                float targetH = 1066 * scale;
                float targetW = bodySrc.Width * (targetH / bodySrc.Height);
                int w = (int)targetW;
                int h = (int)targetH;
                if (w > 760) { w = 760; h = (int)(bodySrc.Height * (760f / bodySrc.Width)); }

                using (var body = new Bitmap(w, h, PixelFormat.Format32bppArgb))
                {
                    using (var bg = Graphics.FromImage(body))
                    {
                        bg.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        bg.PixelOffsetMode = PixelOffsetMode.HighQuality;
                        bg.DrawImage(bodySrc, 0, 0, w, h);
                    }

                    // 去白底 + 偏向家族色的染色
                    var rect = new Rectangle(0, 0, w, h);
                    var data = body.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
                    int bytes = Math.Abs(data.Stride) * h;
                    byte[] buf = new byte[bytes];
                    Marshal.Copy(data.Scan0, buf, 0, bytes);
                    for (int i = 0; i < bytes; i += 4)
                    {
                        byte b = buf[i], gg = buf[i + 1], r = buf[i + 2];
                        int min = Math.Min(r, Math.Min(gg, b));
                        if (min > 238) { buf[i + 3] = 0; continue; }
                        if (min > 222) { buf[i + 3] = (byte)(buf[i + 3] * (238 - min) / 16); }
                        // 80% 原色 + 20% 家族色
                        buf[i + 2] = (byte)(r * 0.8 + palette.R * 0.2);
                        buf[i + 1] = (byte)(gg * 0.8 + palette.G * 0.2);
                        buf[i] = (byte)(b * 0.8 + palette.B * 0.2);
                    }
                    Marshal.Copy(buf, 0, data.Scan0, bytes);
                    body.UnlockBits(data);

                    if (seed % 2 == 1)
                    {
                        body.RotateFlip(RotateFlipType.RotateNoneFlipX);
                    }

                    int x = (800 - w) / 2 + (seed % 5 - 2) * 8;
                    int y = (1066 - h) / 2 + (seed % 7 - 3) * 10 + 30;

                    // 底部一层淡淡的光晕，让主体从背景里浮出来
                    using (var glow = new GraphicsPath())
                    {
                        glow.AddEllipse(x + w * 0.12f, y + h * 0.28f, w * 0.76f, h * 0.62f);
                        using (var path = new PathGradientBrush(glow))
                        {
                            path.CenterColor = Color.FromArgb(46, palette.R, palette.G, palette.B);
                            path.SurroundColors = new[] { Color.FromArgb(0, palette.R, palette.G, palette.B) };
                            g.FillPath(path, glow);
                        }
                    }
                    g.DrawImage(body, x, y, w, h);
                }
            }

            // 顶部与底部轻微压暗，压住边框
            using (var brush = new LinearGradientBrush(new Rectangle(0, 0, 800, 200), Color.FromArgb(90, 0, 0, 0), Color.FromArgb(0, 0, 0, 0), 90f))
            {
                g.FillRectangle(brush, 0, 0, 800, 200);
            }
            using (var brush = new LinearGradientBrush(new Rectangle(0, 866, 800, 200), Color.FromArgb(0, 0, 0, 0), Color.FromArgb(90, 0, 0, 0), 90f))
            {
                g.FillRectangle(brush, 0, 866, 800, 200);
            }

            var codec = GetEncoder(ImageFormat.Jpeg);
            var ps = new EncoderParameters(1);
            ps.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 88L);
            canvas.Save(outPath, codec, ps);
        }
    }

    static ImageCodecInfo GetEncoder(ImageFormat format)
    {
        foreach (var c in ImageCodecInfo.GetImageDecoders())
        {
            if (c.FormatID == format.Guid) return c;
        }
        return null;
    }
}
'@

$manifest = Get-Content $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not (Test-Path $out)) { New-Item -ItemType Directory -Path $out -Force | Out-Null }

$done = 0
foreach ($item in $manifest) {
    $bodyPath = Join-Path $srcDir $item.file
    if (-not (Test-Path $bodyPath)) { Write-Warning "缺少主体图 $($item.file)，跳过 $($item.id)"; continue }
    $outPath = Join-Path $out ($item.id + '.jpg')
    try {
        [GuArt]::Compose($framePath, $bodyPath, $outPath, $item.palette, [int]$item.seed)
        $done++
    } catch {
        Write-Warning "合成失败 $($item.id): $($_.Exception.Message)"
    }
}
Write-Output "合成完成：$done / $($manifest.Count) 张，输出目录 $out"
