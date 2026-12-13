using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
using System.IO;

static class Board {
    [DllImport("hid.dll")] static extern void HidD_GetHidGuid(out Guid g);
    [DllImport("cfgmgr32.dll", CharSet=CharSet.Unicode)]
    static extern int CM_Get_Device_Interface_List_SizeW(out uint n, ref Guid g, string id, uint flags);
    [DllImport("cfgmgr32.dll", CharSet=CharSet.Unicode)]
    static extern int CM_Get_Device_Interface_ListW(ref Guid g,string id,[Out] char[] buf,uint n,uint flags);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern SafeFileHandle CreateFile(string path,uint access,int share,IntPtr security,int mode,int flags,IntPtr template);
    [DllImport("hid.dll")] static extern bool HidD_GetPreparsedData(SafeFileHandle h,out IntPtr p);
    [DllImport("hid.dll")] static extern bool HidD_FreePreparsedData(IntPtr p);
    [DllImport("hid.dll")] static extern int HidP_GetCaps(IntPtr p,[Out] ushort[] caps);
    [DllImport("hid.dll")] static extern bool HidD_SetFeature(SafeFileHandle h,byte[] bytes,int length);

    public static SafeFileHandle Open(){
        Guid g; uint n; HidD_GetHidGuid(out g);
        if(CM_Get_Device_Interface_List_SizeW(out n,ref g,null,0)!=0) throw new IOException("Cannot list USB devices.");
        var buf=new char[n];
        if(CM_Get_Device_Interface_ListW(ref g,null,buf,n,0)!=0) throw new IOException("USB list changed. Try again.");
        string path=null;
        foreach(string item in new string(buf).Split('\0')){
            if(!item.ToLowerInvariant().Contains(@"hid#vid_258a&pid_010c&mi_01&col06#")) continue;
            if(path!=null) throw new IOException("Connect only one Hi75C Pro.");
            path=item;
        }
        if(path==null) throw new IOException("Connect one Hi75C Pro by USB.");
        var h=CreateFile(path,0xc0000000,3,IntPtr.Zero,3,0,IntPtr.Zero);
        try {
            IntPtr p;
            if(h.IsInvalid || !HidD_GetPreparsedData(h,out p)) throw new IOException("Close other lighting apps and reconnect.");
            try {
                var caps=new ushort[32];
                if(HidP_GetCaps(p,caps)!=0x110000 || caps[0]!=1 || caps[1]!=0xff00 || caps[4]!=520)
                    throw new IOException("Unsupported HID interface.");
            } finally { HidD_FreePreparsedData(p); }
            return h;
        } catch {h.Dispose();throw;}
    }
    public static byte[] Report(int[] values,bool release){
        byte[] p=new byte[520];
        new byte[]{6,8,0,0,1,0,122,1}.CopyTo(p,0);
        p[131]=(byte)values[0]; p[95]=(byte)values[1]; p[132]=(byte)values[2]; p[133]=(byte)values[3];
        p[149]=75;p[150]=78;p[151]=(byte)(release?82:66);
        return p;
    }
    public static void Send(SafeFileHandle h,int[] values,bool release){
        if(!HidD_SetFeature(h,Report(values,release),520)) throw new IOException("USB transfer failed. Reconnect the keyboard.");
    }
}

class Knob : Form {
    static readonly Color ink=Color.FromArgb(242,244,248),muted=Color.FromArgb(179,188,202);
    static readonly Color[] hue={Color.FromArgb(65,144,255),Color.FromArgb(194,104,255),Color.FromArgb(52,227,154),Color.FromArgb(255,85,97)};
    readonly string[] names={"Blue","Purple","Green","Red"};
    readonly TrackBar[] sliders=new TrackBar[4];
    readonly Label[] numbers=new Label[4];
    readonly Timer timer=new Timer{Interval=55};
    readonly string file=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Hi75CKnob","levels.txt");
    Label status; Button connect,release; SafeFileHandle device;
    int[] Levels(){return Array.ConvertAll(sliders,s=>s.Value);}
    Label Caption(string text,int x,int y,int w,int size,Color color){
        var l=new Label{Text=text,Bounds=new Rectangle(x,y,w,30),ForeColor=color,Font=new Font("Segoe UI",size,FontStyle.Regular,GraphicsUnit.Pixel)};
        Controls.Add(l);return l;
    }
    Button ActionButton(string title,int x,int y,int width,Action action){
        var b=new Button{Text=title,Bounds=new Rectangle(x,y,width,36),FlatStyle=FlatStyle.Flat,BackColor=Color.FromArgb(45,51,63),ForeColor=ink,Cursor=Cursors.Hand};
        b.FlatAppearance.BorderSize=0;b.Click+=(o,e)=>action();Controls.Add(b);return b;
    }
    public Knob(){
        Text="Hi75C Pro  /  Knob lights";ClientSize=new Size(432,563);DoubleBuffered=true;
        FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;
        BackColor=Color.FromArgb(19,22,28);Font=new Font("Segoe UI",10);
        Caption("Knob lights",22,17,245,23,ink);
        Caption("LEOBOG  /  Hi75C Pro",24,50,250,13,muted);
        connect=ActionButton("Connect",296,24,112,Toggle);
        int[] start={0,96,0,0};
        try{
            var a=Array.ConvertAll(File.ReadAllLines(file),int.Parse);
            if(a.Length==4 && Array.TrueForAll(a,v=>v>=0 && v<=255)) start=a;
        }catch(IOException){}catch(UnauthorizedAccessException){}catch(FormatException){}catch(OverflowException){}
        for(int i=0;i<4;i++){
            int x=24+i%2*204,y=288+i/2*75;
            Caption(names[i],x,y,110,16,hue[i]);
            numbers[i]=Caption("",x+122,y,56,16,ink);numbers[i].TextAlign=ContentAlignment.TopRight;
            sliders[i]=new TrackBar{Minimum=0,Maximum=255,Value=start[i],SmallChange=1,LargeChange=16,
                TickStyle=TickStyle.None,AutoSize=false,Bounds=new Rectangle(x-6,y+31,193,30),AccessibleName=names[i]};
            Controls.Add(sliders[i]);sliders[i].ValueChanged+=(o,e)=>Changed();
        }
        ActionButton("Purple",24,442,90,()=>Preset(0,96,0,0));
        ActionButton("All four",122,442,90,()=>Preset(64,64,64,64));
        ActionButton("Off",220,442,62,()=>Preset(0,0,0,0));
        release=ActionButton("Factory effects",290,442,118,()=>Send(true));release.Enabled=false;
        status=Caption("Preview only. Connect a patched keyboard to go live.",24,497,390,14,muted);
        status.Height=54;
        timer.Tick+=(o,e)=>Send(false);
        FormClosed+=(o,e)=>{Disconnect();timer.Dispose();};
        Changed();
    }
    void Changed(){
        for(int i=0;i<4;i++)numbers[i].Text=sliders[i].Value.ToString();
        Invalidate(new Rectangle(0,80,432,205));
        if(device!=null)timer.Start();
    }
    void Preset(int b,int p,int g,int r){
        int[] v={b,p,g,r};
        for(int i=0;i<4;i++) sliders[i].Value=v[i];
        Changed();
    }
    void Disconnect(){
        timer.Stop();if(device!=null)device.Dispose();device=null;
        connect.Text="Connect";release.Enabled=false;status.Text="Disconnected. Preview only.";
    }
    void Toggle(){
        if(device!=null){Disconnect();return;}
        if(MessageBox.Show("Only connect a Hi75C Pro with this project's firmware patch. Stock firmware may change the whole keyboard.\n\nConnect and apply the preview now?","Check firmware",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
        try{device=Board.Open();connect.Text="Disconnect";release.Enabled=true;Send(false);}
        catch(Exception ex){Disconnect();status.Text=ex.Message;}
    }
    void Send(bool restore){
        timer.Stop();if(device==null)return;
        try{
            Board.Send(device,Levels(),restore);
            status.Text=restore?"Factory effects active. Move a slider to resume.":"Live over USB. Drag a slider to change the lights.";
            if(!restore)try{
                Directory.CreateDirectory(Path.GetDirectoryName(file));
                File.WriteAllLines(file,Array.ConvertAll(Levels(),v=>v.ToString()));
            }catch(Exception){status.Text="Levels sent. Could not save preferences.";}
        }catch(Exception ex){Disconnect();status.Text=ex.Message;}
    }
    protected override void OnPaint(PaintEventArgs e){
        base.OnPaint(e);var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
        using(var edge=new Pen(Color.FromArgb(70,78,91),2)){
            g.DrawEllipse(edge,120,82,192,192);
            g.DrawRectangle(edge,162,124,108,108);
        }
        for(int i=0;i<4;i++){
            int x=162+i%2*108,y=124+i/2*108,v=sliders[i].Value;
            for(int rad=38;rad>11;rad-=2)
                using(var glow=new SolidBrush(Color.FromArgb(v/13,hue[i])))g.FillEllipse(glow,x-rad,y-rad,2*rad,2*rad);
            using(var fill=new SolidBrush(Color.FromArgb(34,39,49)))g.FillEllipse(fill,x-13,y-13,26,26);
            using(var fill=new SolidBrush(Color.FromArgb((int)Math.Sqrt(v*255),hue[i])))g.FillEllipse(fill,x-12,y-12,24,24);
            using(var ring=new Pen(Color.FromArgb(115,hue[i]),1))g.DrawEllipse(ring,x-13,y-13,26,26);
        }
        using(var fill=new SolidBrush(Color.FromArgb(39,44,54)))g.FillEllipse(fill,181,143,70,70);
    }
    [STAThread] static void Main(){
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new Knob());
    }
}
