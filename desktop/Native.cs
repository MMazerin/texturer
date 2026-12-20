using System;
using System.IO;
using System.Windows.Forms;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Runtime.InteropServices;
using System.Threading.Tasks;

internal static class Native {
    [DllImport("TexturerNormals.dll", CallingConvention=CallingConvention.Cdecl)]
    static extern void NormalRows(IntPtr src, IntPtr dst, int width, int height,
                                   int start, int end, float strength, int directX);
    internal static void ConvertMap(string input,string output,bool dx,float strength) {
        BitmapSource frame;
        using(var file=File.OpenRead(input)){
            frame=BitmapDecoder.Create(file,BitmapCreateOptions.PreservePixelFormat |
                BitmapCreateOptions.IgnoreColorProfile,BitmapCacheOption.OnLoad).Frames[0];
        }
        int w=frame.PixelWidth,h=frame.PixelHeight;
        if(w>8192||h>8192||w<1||h<1)throw new Exception("8192 px max");
        if(frame.Format!=PixelFormats.Gray16)frame=new FormatConvertedBitmap(frame,PixelFormats.Gray16,null,0);
        var data=new ushort[w*h];
        frame.CopyPixels(data,w*2,0);
        var rgb=new byte[3*w*h];
        var a=GCHandle.Alloc(data,GCHandleType.Pinned);
        var b=GCHandle.Alloc(rgb,GCHandleType.Pinned);
        try{
            Parallel.For(0,(h+63)/64,i=>NormalRows(a.AddrOfPinnedObject(),b.AddrOfPinnedObject(),
                w,h,i*64,Math.Min(h,i*64+64),strength,dx?1:0));
        } finally {b.Free();a.Free();}
        var png=new PngBitmapEncoder();
        png.Frames.Add(BitmapFrame.Create(BitmapSource.Create(w,h,96,96,PixelFormats.Rgb24,null,rgb,w*3)));
        using(var stream=new FileStream(output,FileMode.CreateNew,FileAccess.Write))png.Save(stream);
    }
    internal static async void Pick(Form owner,bool dx) {
        using(var open=new OpenFileDialog{Title="Hauteur / Height",Filter="PNG, TIFF|*.png;*.tif;*.tiff"}){
            if(open.ShowDialog(owner)!=DialogResult.OK)return;
            using(var save=new SaveFileDialog{Filter="PNG|*.png",FileName=Path.GetFileNameWithoutExtension(open.FileName)+"_Normal_"+(dx?"DX":"GL")+".png",OverwritePrompt=false}){
                if(save.ShowDialog(owner)!=DialogResult.OK)return;
                string src=open.FileName,dst=save.FileName;
                owner.UseWaitCursor=true;
                try{
                    await Task.Run(()=>ConvertMap(src,dst,dx,2));
                    MessageBox.Show(owner,"Normale enregistrée / Normal saved\n"+dst);
                }catch(Exception e){MessageBox.Show(owner,"Choisir un nouveau fichier / Choose a new file\n"+e.Message);}
                finally{owner.UseWaitCursor=false;}
            }
        }
    }
}
