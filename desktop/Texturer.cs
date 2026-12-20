using System;
using System.IO;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Reflection;
using System.Windows.Forms;
using System.Drawing;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program {
    [DllImport("kernel32", SetLastError=true,CharSet=CharSet.Unicode)]
    static extern IntPtr LoadLibrary(string path);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    internal static readonly string Root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"mm.Texturer");
    internal static readonly string App=Path.Combine(Root,"1.0.0");
    internal static bool Check;
    static byte[] Resource(string name){
        using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream(name)){
            if(s==null)return null;
            using(var m=new MemoryStream()){s.CopyTo(m);return m.ToArray();}
        }
    }
    [STAThread] static int Main(string[] args){
        Check=args.Length==1 && args[0]=="--smoke";
        try{
            SetProcessDPIAware();
            Directory.CreateDirectory(App);
            foreach(string item in new[]{"LICENSE.txt","NOTICE.txt"}) Write(Path.Combine(App,item),Resource(item));
            AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{
                string name=new AssemblyName(e.Name).Name;
                if(name!="Microsoft.Web.WebView2.Core"&&name!="Microsoft.Web.WebView2.WinForms")return null;
                return Assembly.Load(Resource(name+".dll"));
            };
            string kernel=Path.Combine(App,"TexturerNormals.dll");
            Write(kernel,Resource("TexturerNormals.dll"));
            if(LoadLibrary(kernel)==IntPtr.Zero)throw new Exception("TexturerNormals.dll");
            if(args.Length==3 && (args[0]=="--normal-gl"||args[0]=="--normal-dx")){
                try{Native.ConvertMap(args[1],args[2],args[0]=="--normal-dx",2);return 0;}
                catch{return 2;}
            }
            string native=Path.Combine(App,"WebView2Loader.dll");
            Write(native,Resource("WebView2Loader.dll"));
            if(LoadLibrary(native)==IntPtr.Zero) throw new Exception("WebView2Loader unavailable");
            Write(Path.Combine(App,"Texturer.html"),Resource("Texturer.html"));
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            return Run(args);
        }catch(Exception e){Error(e);return 1;}
    }
    static void Write(string file,byte[] data){
        if(File.Exists(file)&&System.Linq.Enumerable.SequenceEqual(File.ReadAllBytes(file),data))return;
        File.WriteAllBytes(file,data);
    }
    internal static void Error(Exception e){
        if(Check)File.WriteAllText(Path.Combine(Root,"smoke.log"),e.ToString());
        else MessageBox.Show(e.Message+"\nMicrosoft Edge WebView2 Runtime x64 requis / required.","mm. Texturer");
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static int Run(string[] args){
        using(var f=new Studio(args)){Application.Run(f);return f.Result;}
    }
}
sealed class Studio:Form {
    readonly WebView2 web=new WebView2();
    readonly Timer timer=new Timer{Interval=1000};
    readonly MenuStrip menu=new MenuStrip();
    readonly string[] args;
    int ticks;
    internal int Result=1;
    public Studio(string[] argv){
        args=argv;Text="mm. Texturer   •   1.0";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Width=1520;Height=970;MinimumSize=new Size(880,650);
        WindowState=Program.Check?FormWindowState.Normal:FormWindowState.Maximized;
        if(Program.Check){ShowInTaskbar=false;Opacity=0;}
        BackColor=Color.FromArgb(22,24,29);
        web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;
        var file=new ToolStripMenuItem("Fichier / File");
        var open=new ToolStripMenuItem("Ouvrir… / Open…  OBJ, FBX, glTF, textures");
        open.ShortcutKeys=Keys.Control|Keys.O;
        open.Click+=(s,e)=>{using(var dialog=new OpenFileDialog{Multiselect=true,Filter="Texturer|*.obj;*.fbx;*.gltf;*.bin;*.glb;*.mtl;*.png;*.jpg;*.jpeg;*.bmp;*.webp;*.tif;*.tiff;*.exr;*.tga;*.texturer|Modèles 3D / 3D models|*.obj;*.fbx;*.glb;*.gltf;*.bin|Textures|*.png;*.jpg;*.jpeg;*.bmp;*.webp;*.tif;*.tiff;*.exr;*.tga"})if(dialog.ShowDialog(this)==DialogResult.OK)OpenFiles(dialog.FileNames);};
        file.DropDownItems.Add(open);
        Add(file,"Ouvrir un projet… / Open project…",Keys.Control|Keys.Shift|Keys.O,"shelf","openProject");
        Add(file,"Enregistrer le projet… / Save project…",Keys.Control|Keys.S,"shelf","downloadProject");
        Add(file,"Exporter le pack… / Export pack…",Keys.Control|Keys.E,"zip");
        file.DropDownItems.Add("Quitter / Exit",null,(s,e)=>Close());
        var edit=new ToolStripMenuItem("Édition / Edit");
        Add(edit,"Annuler le calque / Undo layer",Keys.None,"backward");Add(edit,"Rétablir / Redo",Keys.None,"forward");
        Add(edit,"Bibliothèque / Library",Keys.Control|Keys.L,"shelf");
        menu.Items.Add(file);menu.Items.Add(edit);
        menu.Items.Add("Plein écran / Full screen",null,(s,e)=>{
            FormBorderStyle=FormBorderStyle==FormBorderStyle.None?FormBorderStyle.Sizable:FormBorderStyle.None;
            WindowState=FormWindowState.Maximized;
        });
        var native=new ToolStripMenuItem("Hauteur → Normale / Height → Normal · C++");
        native.DropDownItems.Add("OpenGL +Y",null,(s,e)=>Native.Pick(this,false));
        native.DropDownItems.Add("DirectX −Y",null,(s,e)=>Native.Pick(this,true));
        menu.Items.Add(native);
        menu.Items.Add("Mises à jour / Updates",null,(s,e)=>System.Diagnostics.Process.Start("https://github.com/MMazerin/texturer/releases/latest"));
        Controls.Add(web);Controls.Add(menu);MainMenuStrip=menu;
        Shown+=Boot;
    }
    void OpenFiles(string[] paths){
        try{
            if(paths.Length==1&&paths[0].EndsWith(".texturer",StringComparison.OrdinalIgnoreCase)){
                web.CoreWebView2.PostWebMessageAsString(File.ReadAllText(paths[0]));return;
            }
            var entries=new List<object>();
            long bytes=0;
            foreach(string path in paths){
                string ext=Path.GetExtension(path).ToLowerInvariant();
                if(Array.IndexOf(new[]{".fbx",".obj",".glb",".gltf",".bin",".mtl",".png",".jpg",".jpeg",".webp",".bmp",".tif",".tiff",".exr",".tga"},ext)<0)continue;
                bytes+=new FileInfo(path).Length;
                if(bytes>64*1024*1024){MessageBox.Show("Au-delà de 64 Mio, utilisez le bouton Ouvrir de l’atelier ou le glisser-déposer. / Above 64 MiB use Open in the workspace or drag and drop.");return;}
                entries.Add(new{name=Path.GetFileName(path),type=ext==".jpg"?"image/jpeg":"image/"+ext.TrimStart('.'),content=Convert.ToBase64String(File.ReadAllBytes(path))});
            }
            web.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer{MaxJsonLength=int.MaxValue}.Serialize(entries));
        }catch(Exception e){MessageBox.Show(e.Message);}
    }
    void Add(ToolStripMenuItem parent,string label,Keys keys,params string[] ids){
        var item=new ToolStripMenuItem(label);
        if(keys!=Keys.None)item.ShortcutKeys=keys;
        item.Click+=async(s,e)=>{
            if(web.CoreWebView2==null)return;
            foreach(var id in ids) await web.ExecuteScriptAsync("document.getElementById('"+id+"').click()");
        };
        parent.DropDownItems.Add(item);
    }
    async void Boot(object sender,EventArgs e){
        try{
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Root,Program.Check?"CheckProfile":"Profile"));
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.SetVirtualHostNameToFolderMapping("texturer.local",Program.App,CoreWebView2HostResourceAccessKind.Deny);
            string start="https://texturer.local/Texturer.html";
            core.NavigationStarting+=(s,a)=>a.Cancel=a.Uri!=start;
            core.NewWindowRequested+=(s,a)=>a.Handled=true;
            core.DownloadStarting+=(s,a)=>{
                using(var dialog=new SaveFileDialog{FileName=Path.GetFileName(a.ResultFilePath),OverwritePrompt=true}){
                    a.Handled=true;
                    if(dialog.ShowDialog(this)!=DialogResult.OK)a.Cancel=true;
                    else a.ResultFilePath=dialog.FileName;
                }
            };
            core.NavigationCompleted+=(s,a)=>{
                if(!a.IsSuccess){Program.Error(new Exception(a.WebErrorStatus.ToString()));Close();return;}
                Result=0;
                if(Program.Check){Result=2;timer.Start();}
                else if(args.Length>0)OpenFiles(args);
            };
            timer.Tick+=async(s,a)=>{
                timer.Stop();
                try{
                    string test=await web.ExecuteScriptAsync("document.querySelectorAll('#strip button').length===9 && !document.getElementById('zip').disabled && !!window.chrome.webview");
                    if(test=="true"){File.WriteAllText(Path.Combine(Program.Root,"smoke.log"),"TEXTURER_DESKTOP_OK "+core.Environment.BrowserVersionString);Result=0;Close();}
                    else if(++ticks>60){Program.Error(new Exception("Timeout"));Close();}else timer.Start();
                }catch(Exception ex){Program.Error(ex);Close();}
            };
            core.Navigate(start);
        }catch(Exception ex){Program.Error(ex);Close();}
    }
}
