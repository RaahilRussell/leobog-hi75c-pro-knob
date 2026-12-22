using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32.SafeHandles;
using WebView = Microsoft.Web.WebView2.WinForms.WebView2;

[assembly: AssemblyTitle("Hi75C Studio")]
[assembly: AssemblyProduct("Hi75C Studio")]
[assembly: AssemblyDescription("Unofficial control app for the LEOBOG Hi75C Pro")]
[assembly: AssemblyCopyright("Copyright (c) 2026 Raahil Russell. MIT License")]
[assembly: AssemblyVersion("1.0.0.0")]

// USB side. Only sees the Hi75C Pro control interface and only moves 520-byte feature reports.
static class Usb {
    const int Size=520;
    [DllImport("hid.dll")] static extern void HidD_GetHidGuid(out Guid g);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Get_Device_Interface_List_SizeW(out uint n,ref Guid g,string id,uint flags);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Get_Device_Interface_ListW(ref Guid g,string id,[Out] char[] buf,uint n,uint flags);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern SafeFileHandle CreateFile(string path,uint access,int share,IntPtr security,int mode,int flags,IntPtr template);
    [DllImport("hid.dll")] static extern bool HidD_GetPreparsedData(SafeFileHandle h,out IntPtr p);
    [DllImport("hid.dll")] static extern bool HidD_FreePreparsedData(IntPtr p);
    [DllImport("hid.dll")] static extern int HidP_GetCaps(IntPtr p,[Out] ushort[] caps);
    [DllImport("hid.dll",SetLastError=true)] static extern bool HidD_SetFeature(SafeFileHandle h,byte[] b,int n);
    [DllImport("hid.dll",SetLastError=true)] static extern bool HidD_GetFeature(SafeFileHandle h,byte[] b,int n);
    static readonly Dictionary<string,SafeFileHandle> open=new Dictionary<string,SafeFileHandle>();

    public static string[] List(){
        for(int attempt=0;attempt<3;attempt++){
            Guid g; uint n; HidD_GetHidGuid(out g);
            if(CM_Get_Device_Interface_List_SizeW(out n,ref g,null,0)!=0) continue;
            var buf=new char[n];
            if(CM_Get_Device_Interface_ListW(ref g,null,buf,n,0)!=0) continue;
            return new string(buf).Split('\0').Where(p=>p.ToLowerInvariant().Contains(@"hid#vid_258a&pid_010c&mi_01&col06#")).ToArray();
        }
        throw new IOException("Windows could not list USB devices");
    }
    public static void Open(string id){
        if(!List().Contains(id)) throw new IOException("That keyboard is no longer connected");
        Close(id);
        var h=CreateFile(id,0xc0000000,3,IntPtr.Zero,3,0,IntPtr.Zero);
        try{
            IntPtr p; if(h.IsInvalid||!HidD_GetPreparsedData(h,out p)) throw new IOException("Another app is using the keyboard");
            try{
                var caps=new ushort[32];
                if(HidP_GetCaps(p,caps)!=0x110000||caps[0]!=1||caps[1]!=0xff00||caps[4]!=Size) throw new IOException("Unsupported USB interface");
            }finally{HidD_FreePreparsedData(p);}
        }catch{h.Dispose();throw;}
        lock(open) open[id]=h;
    }
    static SafeFileHandle Handle(string id){ lock(open){ SafeFileHandle h; if(!open.TryGetValue(id,out h)) throw new IOException("The keyboard is not open"); return h; } }
    public static void Close(string id){ lock(open){ SafeFileHandle h; if(open.TryGetValue(id,out h)){h.Dispose();open.Remove(id);} } }
    public static void CloseAll(){ lock(open){ foreach(var h in open.Values)h.Dispose(); open.Clear(); } }
    // Only the commands Studio uses. Anything else never reaches the keyboard.
    static readonly byte[] allowed={0x82,0x83,0x84,0x03,0x04,0x06,0x08};
    public static byte[] Parse(string hex){
        if(hex==null||hex.Length!=Size*2) throw new IOException("Wrong report size");
        var b=new byte[Size]; for(int i=0;i<Size;i++) b[i]=Convert.ToByte(hex.Substring(i*2,2),16);
        if(b[0]!=6||!allowed.Contains(b[1])) throw new IOException("Blocked an unknown command");
        return b;
    }
    public static void Send(string id,string hex){
        var b=Parse(hex); if(!HidD_SetFeature(Handle(id),b,Size)) throw new IOException("USB transfer failed. Reconnect the keyboard");
    }
    public static string Receive(string id){
        var b=new byte[Size]; b[0]=6; if(!HidD_GetFeature(Handle(id),b,Size)) throw new IOException("USB read failed. Reconnect the keyboard");
        return BitConverter.ToString(b).Replace("-","");
    }
}

class Studio : Form {
    const string Origin="https://studio.invalid/";
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int attribute,ref int value,int size);
    readonly WebView view=new WebView{Dock=DockStyle.Fill};
    readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=1<<20};
    readonly System.Windows.Forms.Timer plug=new System.Windows.Forms.Timer{Interval=400};
    readonly string test; string[] seen=new string[0]; bool dirty;
    int titleColor=0x120804, titleDark=1;

    public Studio(string testFile){
        test=testFile; Text="Hi75C Studio"; AutoScaleMode=AutoScaleMode.None;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(4,8,18); StartPosition=FormStartPosition.CenterScreen;
        float dpi; using(var g=CreateGraphics()) dpi=g.DpiX/96f;
        var area=Screen.PrimaryScreen.WorkingArea;
        ClientSize=new Size(Math.Min((int)(1280*dpi),area.Width-40),Math.Min((int)(860*dpi),area.Height-60));
        MinimumSize=new Size((int)(420*dpi),(int)(560*dpi));
        view.DefaultBackgroundColor=BackColor; Controls.Add(view);
        plug.Tick+=(o,e)=>{plug.Stop();Plugged();};
        Shown+=async(o,e)=>{ try{ await Start(); }catch(Exception x){ Failed(x); } };
        FormClosing+=(o,e)=>{
            if(dirty&&e.CloseReason==CloseReason.UserClosing&&MessageBox.Show(this,"Close without saving your changes to the keyboard?","Hi75C Studio",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes) e.Cancel=true;
        };
        FormClosed+=(o,e)=>Usb.CloseAll();
    }
    void Failed(Exception x){
        if(test!=null){File.WriteAllText(test,"FAIL "+x);Environment.Exit(1);}
        bool missing=x is WebView2RuntimeNotFoundException;
        MessageBox.Show(this,missing?"Windows is missing the Microsoft Edge WebView2 Runtime. Install it from microsoft.com/edge/webview2, then open Hi75C Studio again.":"Hi75C Studio could not start.\n\n"+x.Message,"Hi75C Studio",MessageBoxButtons.OK,MessageBoxIcon.Error);
        dirty=false;Close();
    }
    async Task Start(){
        Paint_();
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Folder,test==null?"data":"test-data"));
        await view.EnsureCoreWebView2Async(env);
        var core=view.CoreWebView2; var s=core.Settings;
        s.AreDevToolsEnabled=false; s.AreDefaultContextMenusEnabled=false; s.IsStatusBarEnabled=false; s.IsZoomControlEnabled=true;
        s.AreBrowserAcceleratorKeysEnabled=false; s.IsGeneralAutofillEnabled=false; s.IsPasswordAutosaveEnabled=false;
        // The page comes from inside this exe. Nothing is loaded from the internet.
        core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
        core.WebResourceRequested+=(o,e)=>{
            if(e.Request.Uri.StartsWith("blob:")||e.Request.Uri.StartsWith("data:")) return;
            e.Response=e.Request.Uri==Origin
                ?env.CreateWebResourceResponse(new MemoryStream(Program.Resource("page.html")),200,"OK","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store")
                :env.CreateWebResourceResponse(null,404,"Not found","");
        };
        core.NavigationStarting+=(o,e)=>{ if(e.Uri!=Origin) e.Cancel=true; };
        core.NewWindowRequested+=(o,e)=>{ e.Handled=true; };
        core.PermissionRequested+=(o,e)=>{ e.State=CoreWebView2PermissionState.Deny; };
        core.WebMessageReceived+=OnMessage;
        core.ProcessFailed+=(o,e)=>{ if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited) BeginInvoke((Action)(()=>core.Reload())); };
        seen=Usb.List(); core.Navigate(Origin);
    }
    void Post(object o){ if(!IsDisposed&&view.CoreWebView2!=null) view.CoreWebView2.PostWebMessageAsJson(json.Serialize(o)); }
    async void OnMessage(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=Origin) return;
        object n=null;
        try{
            var m=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson); n=m["n"];
            string cmd=(string)m["cmd"],id=Get(m,"id"),data=Get(m,"data"); object result=null;
            switch(cmd){
                case "list": result=await Task.Run(()=>Usb.List()); break;
                case "open": await Task.Run(()=>Usb.Open(id)); break;
                case "close": Usb.Close(id); break;
                case "send": await Task.Run(()=>Usb.Send(id,data)); break;
                case "receive": result=await Task.Run(()=>Usb.Receive(id)); break;
                case "dirty": dirty=data=="1"; break;
                case "look": titleColor=Convert.ToInt32(data.Substring(4,2)+data.Substring(2,2)+data.Substring(0,2),16); titleDark=data[6]=='1'?0:1; Paint_(); break;
                case "licenses": result=Encoding.UTF8.GetString(Program.Resource("licenses.txt")); break;
                case "ready": if(test!=null) BeginInvoke((Action)(async()=>await SelfTest(data))); break;
                default: throw new IOException("Unknown request");
            }
            Post(new{n=n,result=result});
        }catch(Exception x){ if(n!=null) Post(new{n=n,error=x.Message}); }
    }
    static string Get(Dictionary<string,object> m,string k){ object v; return m.TryGetValue(k,out v)?v as string:null; }
    void Paint_(){ // Matches the title bar to the theme. Older Windows versions ignore this.
        DwmSetWindowAttribute(Handle,20,ref titleDark,4); DwmSetWindowAttribute(Handle,35,ref titleColor,4);
    }
    protected override void WndProc(ref Message m){ if(m.Msg==0x219){plug.Stop();plug.Start();} base.WndProc(ref m); }
    void Plugged(){
        string[] now; try{now=Usb.List();}catch(IOException){return;}
        foreach(var id in seen.Except(now)){Usb.Close(id);Post(new Dictionary<string,object>{{"event","disconnect"},{"id",id}});}
        foreach(var id in now.Except(seen)) Post(new Dictionary<string,object>{{"event","connect"},{"id",id}});
        seen=now;
    }
    async Task SelfTest(string keys){
        try{
            if(keys!="82") throw new Exception("Page drew "+keys+" keys");
            await Task.Delay(1500);
            Func<string,Task<string>> js=s=>view.CoreWebView2.ExecuteScriptAsync(s);
            string kept=await js("(()=>{localStorage.setItem('t','1');return localStorage.getItem('t')})()"); if(kept!="\"1\"") throw new Exception("Storage "+kept);
            string text=await js("document.getElementById('connText').textContent"); if(text!="\"No keyboard connected\"") throw new Exception("Status "+text);
            await js("document.getElementById('connect').click()"); await Task.Delay(600);
            text=await js("document.getElementById('toast').textContent"); if(!text.Contains("No Hi75C Pro found")) throw new Exception("Toast "+text);
            foreach(var bad in new[]{new string('0',1040),"0675"+new string('0',1036),"06"}){ bool blocked=false; try{Usb.Parse(bad);}catch(IOException){blocked=true;} if(!blocked) throw new Exception("Accepted a bad command"); }
            if(Usb.Parse("0683"+new string('0',1036))[1]!=0x83) throw new Exception("Rejected a good command");
            string notices=Encoding.UTF8.GetString(Program.Resource("licenses.txt")); if(!notices.Contains("Raahil Russell")||!notices.Contains("Microsoft Corporation")) throw new Exception("License notices missing");
            using(var f=File.Create(test+".png")) await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            File.WriteAllText(test,"PASS "+view.CoreWebView2.Environment.BrowserVersionString); Environment.Exit(0);
        }catch(Exception x){Failed(x);}
    }
}

static class Program {
    public static readonly string Folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Hi75CStudio");
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string cls,string title);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h,int how);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    public static byte[] Resource(string name){
        using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream(name)){ var b=new byte[s.Length]; int at=0,n; while(at<b.Length&&(n=s.Read(b,at,b.Length-at))>0)at+=n; return b; }
    }
    [STAThread] static int Main(string[] args){
        AppDomain.CurrentDomain.AssemblyResolve+=(o,e)=>{ string n=new AssemblyName(e.Name).Name+".dll"; return Assembly.GetExecutingAssembly().GetManifestResourceNames().Contains(n)?Assembly.Load(Resource(n)):null; };
        string test=args.Length==2&&args[0]=="--selftest"?Path.GetFullPath(args[1]):null;
        bool mine; using(var once=new Mutex(true,"Hi75CStudio"+(test==null?"":"Test"),out mine)){
            if(!mine){ var w=FindWindow(null,"Hi75C Studio"); if(w!=IntPtr.Zero){ if(IsIconic(w))ShowWindow(w,9); SetForegroundWindow(w); } return 0; }
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
            try{ Loader(); Run(test); return 0; }
            catch(Exception x){ if(test!=null)File.WriteAllText(test,"FAIL "+x); else MessageBox.Show("Hi75C Studio could not start.\n\n"+x.Message,"Hi75C Studio"); return 1; }
        }
    }
    // The one native DLL cannot load from memory, so it is written next to the app's own data.
    [MethodImpl(MethodImplOptions.NoInlining)] static void Loader(){
        string dir=Path.Combine(Folder,"bin"),file=Path.Combine(dir,"WebView2Loader.dll"); var dll=Resource("WebView2Loader.dll");
        Directory.CreateDirectory(dir);
        if(!File.Exists(file)||!File.ReadAllBytes(file).SequenceEqual(dll)) File.WriteAllBytes(file,dll);
        CoreWebView2Environment.SetLoaderDllFolderPath(dir);
    }
    [MethodImpl(MethodImplOptions.NoInlining)] static void Run(string test){ Application.Run(new Studio(test)); }
}
