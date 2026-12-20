using System;
using System.Windows.Forms;
using System.IO;
using System.Reflection;
using System.Diagnostics;
class Setup {
    [STAThread] static int Main(string[] args){
        bool test=args.Length==1 && args[0]=="--smoke";
        string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","mm.Texturer");
        if(test)dir=Path.Combine(Path.GetTempPath(),"Texturer-"+Guid.NewGuid().ToString("N"));
        string exe=Path.Combine(dir,"Texturer.exe");
        string link=Path.Combine(test?dir:Environment.GetFolderPath(Environment.SpecialFolder.Programs),"mm. Texturer.lnk");
        if(!test && MessageBox.Show("Installer ou mettre à jour pour ce compte ?\nInstall or update for this account?\n"+dir,"mm. Texturer",MessageBoxButtons.OKCancel)!=DialogResult.OK)return 0;
        try{
            Directory.CreateDirectory(dir);
            using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("Texturer.exe"))
            using(var output=File.Open(exe+".new",FileMode.Create,FileAccess.Write))input.CopyTo(output);
            if(File.Exists(exe))File.Replace(exe+".new",exe,null);
            else File.Move(exe+".new",exe);
            dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            dynamic shortcut=shell.CreateShortcut(link);
            shortcut.TargetPath=exe;
            shortcut.WorkingDirectory=dir;
            shortcut.Save();
            if(test){
                if(!File.Exists(link)||!File.Exists(exe))return 2;
                File.Delete(link);File.Delete(exe);Directory.Delete(dir,false);
            }else MessageBox.Show("Installation terminée. Ouvrir depuis le menu Démarrer.\nInstalled. Open from the Start menu.","mm. Texturer");
            return 0;
        }catch(Exception e){
            if(!test)MessageBox.Show("Fermer Texturer avant la mise à jour. / Close Texturer before updating.\n"+e.Message);
            return 1;
        }
    }
}
