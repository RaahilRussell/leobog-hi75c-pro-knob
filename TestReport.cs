using System;

class TestReport {
    static void Main() {
        for (int i=0; i<256; i++) {
            foreach (bool release in new bool[]{true,false}) {
                byte[] expected = new byte[520];
                new byte[]{6,8,0,0,1,0,122,1}.CopyTo(expected,0);
                expected[131]=(byte)i;
                expected[95]=(byte)(255-i);
                expected[132]=73;
                expected[133]=154;
                System.Text.Encoding.ASCII.GetBytes(release?"KNR":"KNB").CopyTo(expected,149);
                byte[] actual=Board.Report(new int[]{i,255-i,73,154},release);
                if (!System.Linq.Enumerable.SequenceEqual(expected,actual))
                    throw new Exception("Incorrect HID report");
            }
        }
        Console.WriteLine("512 Windows packet cases passed");
    }
}
