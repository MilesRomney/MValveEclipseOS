// SPDX-License-Identifier: GPL-3.0-only
import Cocoa
import CoreMIDI
import WebKit
import AVFoundation
import CoreAudio
import UniformTypeIdentifiers

// Connect only to one uniquely identified pair. Never send controls to a default MIDI port.
final class Link {
    var client:MIDIClientRef=0, input:MIDIPortRef=0, output:MIDIPortRef=0
    var src:MIDIEndpointRef=0, dest:MIDIEndpointRef=0
    var data=[UInt8]()
    var display:([UInt8])->Void = {_ in}
    var receive:([UInt8])->Void = {_ in}
    init() {
        MIDIClientCreateWithBlock("Eclipse" as CFString,&client){ [weak self] _ in
            DispatchQueue.main.async { self?.connect() }
        }
        MIDIOutputPortCreate(client,"Panel Out" as CFString,&output)
        MIDIInputPortCreateWithBlock(client,"Panel In" as CFString,&input){ [weak self] list,_ in
            var bytes=[UInt8]()
            // Walk the original variable-length list, including coalesced LCD packets.
            let first=MemoryLayout<MIDIPacketList>.offset(of: \MIDIPacketList.packet)!
            var p=UnsafeRawPointer(list).advanced(by:first).assumingMemoryBound(to:MIDIPacket.self)
            for _ in 0..<list.pointee.numPackets {
                let n=Int(p.pointee.length)
                let address=UnsafeRawPointer(p).advanced(by:10).assumingMemoryBound(to:UInt8.self)
                bytes.append(contentsOf:UnsafeBufferPointer(start:address,count:n))
                p=UnsafePointer(MIDIPacketNext(p))
            }
            let copy=bytes
            DispatchQueue.main.async { self?.accept(copy) }
        }
        connect()
    }
    func matching(_ e:MIDIEndpointRef)->Bool {
        var name:Unmanaged<CFString>?
        guard MIDIObjectGetStringProperty(e,kMIDIPropertyDisplayName,&name)==noErr,let s=name?.takeRetainedValue() as String? else {return false}
        return s=="Felucca" || s=="Felucca MIDI"
    }
    func connect() {
        let a=(0..<MIDIGetNumberOfSources()).map(MIDIGetSource).filter(matching)
        let b=(0..<MIDIGetNumberOfDestinations()).map(MIDIGetDestination).filter(matching)
        let newSrc:MIDIEndpointRef = a.count==1 && b.count==1 ? a[0] : 0
        if newSrc != src {
            if src != 0 { MIDIPortDisconnectSource(input,src) }
            src=newSrc; data=[]
            if src != 0 && MIDIPortConnectSource(input,src,nil) != noErr { src=0 }
        }
        dest=src==0 ? 0 : b[0]
    }
    func accept(_ bytes:[UInt8]) {
        for b in bytes {
            if b==240 { data=[b] }
            else if b==247 {
                if data.count>=71 && data.starts(with:[240,125,70,76,110,1]) {receive(Array(data.dropFirst(5)))}
                if (7...95).contains(data.count) && data.starts(with:[240,125,70,76,111]) {display(Array(data.dropFirst(5)))}
                data=[]
            } else if b<128 && !data.isEmpty && data.count<180 {data.append(b)}
        }
    }
    func send(_ a:[UInt8],command:UInt8=110) {
        guard dest != 0, a.count<=8, a.allSatisfy({$0<128}) else {return}
        let msg:[UInt8]=[240,125,70,76,command]+a+[247]
        var list=MIDIPacketList()
        let p=MIDIPacketListInit(&list)
        _ = MIDIPacketListAdd(&list,MemoryLayout<MIDIPacketList>.size,p,0,msg.count,msg)
        MIDISend(output,dest,&list)
    }
}

func speakerUID()->String? {
    var a=AudioObjectPropertyAddress(mSelector:kAudioHardwarePropertyDevices,mScope:kAudioObjectPropertyScopeGlobal,mElement:kAudioObjectPropertyElementMain)
    var size:UInt32=0
    guard AudioObjectGetPropertyDataSize(1,&a,0,nil,&size)==0 else{return nil}
    var ids=[AudioDeviceID](repeating:0,count:Int(size)/4)
    guard AudioObjectGetPropertyData(1,&a,0,nil,&size,&ids)==0 else{return nil}
    for id in ids {
        var transport:UInt32=0
        a.mSelector=kAudioDevicePropertyTransportType; a.mScope=kAudioObjectPropertyScopeGlobal;size=4
        guard AudioObjectGetPropertyData(id,&a,0,nil,&size,&transport)==0, transport==kAudioDeviceTransportTypeBuiltIn else {continue}
        a.mScope=kAudioDevicePropertyScopeOutput;a.mSelector=kAudioDevicePropertyStreams
        guard AudioObjectGetPropertyDataSize(id,&a,0,nil,&size)==0, size>0 else {continue}
        a.mScope=kAudioObjectPropertyScopeGlobal;a.mSelector=kAudioDevicePropertyDeviceUID
        var uid:Unmanaged<CFString>?;size=UInt32(MemoryLayout.size(ofValue:uid))
        if AudioObjectGetPropertyData(id,&a,0,nil,&size,&uid)==0 {return uid?.takeRetainedValue() as String?}
    }
    return nil
}

// AVFoundation binds only the FM-1 input. USB capture precedes the DAC mute in firmware.
final class Monitor:NSObject,AVCaptureAudioDataOutputSampleBufferDelegate {
    let session=AVCaptureSession(), preview=AVCaptureAudioPreviewOutput()
    let queue=DispatchQueue(label:"Eclipse.monitor")
    var last=Date.distantPast
    var requested=false
    var gain:Float=0.24
    func captureOutput(_ output:AVCaptureOutput,didOutput sampleBuffer:CMSampleBuffer,from connection:AVCaptureConnection) {
        if CMSampleBufferGetNumSamples(sampleBuffer)>0 { DispatchQueue.main.async {self.last=Date()} }
    }
    var live:Bool { requested && session.isRunning && Date().timeIntervalSince(last)<0.4 }
    func stop() {
        requested=false; preview.volume=0;last = .distantPast
        if session.isRunning {session.stopRunning()}
        for i in session.inputs {session.removeInput(i)}
        for o in session.outputs {session.removeOutput(o)}
    }
    func start(_ done:@escaping(String)->Void) {
        requested=true
        AVCaptureDevice.requestAccess(for:.audio){ ok in DispatchQueue.main.async {
            guard self.requested else{return}
            let inputs=AVCaptureDevice.DiscoverySession(deviceTypes:[.microphone,.external],mediaType:.audio,position:.unspecified).devices.filter{$0.localizedName=="Felucca"}
            guard ok else { self.stop();done("Allow audio input for Eclipse in Privacy & Security → Microphone.");return }
            guard inputs.count==1,let input=try? AVCaptureDeviceInput(device:inputs[0]), let uid=speakerUID() else {
                self.stop();done("FM-1 USB audio or built-in Mac speakers unavailable.");return
            }
            let probe=AVCaptureAudioDataOutput()
            probe.setSampleBufferDelegate(self,queue:self.queue)
            guard self.session.canAddInput(input) else{self.stop();done("USB input unavailable.");return}
            self.session.addInput(input)
            for o:AVCaptureOutput in [self.preview,probe] {
                guard self.session.canAddOutput(o) else{self.stop();done("Audio routing unavailable.");return}
                self.session.addOutput(o)
            }
            self.preview.outputDeviceUniqueID=uid
            self.preview.volume=self.gain
            self.session.startRunning()
            DispatchQueue.main.asyncAfter(deadline:.now()+2){
                if self.requested && !self.live {self.stop();done("No USB audio received. Check the FM-1 connection.")}
            }
        }}
    }
}

final class App:NSObject,NSApplicationDelegate,NSWindowDelegate,WKScriptMessageHandler,WKNavigationDelegate {
    var window:NSWindow!, web:WKWebView!
    let midi=Link(), audio=Monitor()
    var last=Date.distantPast, tick=0, ready=false, installing=false
    var keys=0, buttons=0, releaseAttempts=0
    var hoveredDial:Int?
    var lcdPackets=[[UInt8]]()
    var lcdReset=true, lcdNext=0
    var visibleFrame=[UInt8]()
    var rendered=Date.distantPast
    var queue=[[UInt8]]()
    let library=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("Eclipse/Firmware")
    let root=Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
    var active:Bool {Date().timeIntervalSince(last)<1.1}
    func emit(_ key:String,_ value:Any) {
        guard ready,let json=try? JSONSerialization.data(withJSONObject:[key,value]) else{return}
        web.evaluateJavaScript("window.incoming(..."+String(decoding:json,as:UTF8.self)+")",completionHandler:nil)
    }
    func applicationDidFinishLaunching(_ n:Notification) {
        let cfg=WKWebViewConfiguration()
        cfg.userContentController.add(self,name:"bridge")
        web=WKWebView(frame:.zero,configuration:cfg)
        web.navigationDelegate=self
        let size=NSScreen.main?.visibleFrame.size ?? NSSize(width:1280,height:840)
        window=NSWindow(contentRect:NSMakeRect(0,0,min(1230,size.width-36),min(880,size.height-66)),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        window.title="Eclipse  ·  FM-1";window.delegate=self
        window.minSize=NSSize(width:920,height:650)
        window.contentView=web; window.appearance=NSAppearance(named:.darkAqua)
        window.center();window.makeKeyAndOrderFront(nil)
        let url=Bundle.main.url(forResource:"index",withExtension:"html")!
        web.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())
        let menu=NSMenu(), item=NSMenuItem(), app=NSMenu()
        menu.addItem(item);item.submenu=app
        app.addItem(withTitle:"Quit Eclipse",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        NSApp.mainMenu=menu;NSApp.activate(ignoringOtherApps:true)
        midi.display={ [weak self] packet in
            guard let self=self,self.ready,self.active else{return}
            if self.lcdPackets.count<512 {self.lcdPackets.append(packet)}
            else {self.lcdPackets=[];self.lcdReset=true}
        }
        midi.receive={ [weak self] state in
            guard let self=self else{return}
            self.last=Date()
            if state.count>=66 && [22,32,42,52].allSatisfy({state[$0]==0}) {self.releaseAttempts=0}
            if state != self.visibleFrame || Date().timeIntervalSince(self.rendered)>0.45 {
                self.visibleFrame=state;self.rendered=Date();self.emit("frame",state)
            }
        }
        NSEvent.addLocalMonitorForEvents(matching:.flagsChanged){ [weak self] e in
            self?.emit("shift",e.modifierFlags.contains(.shift)); return e
        }
        // Consume scroll only inside a dial. Trackpad inertia must never spin
        // a preset selector after the user's fingers leave the trackpad.
        NSEvent.addLocalMonitorForEvents(matching:.scrollWheel){ [weak self] event in
            guard let self=self, event.window === self.window, self.active,
                  let dial=self.hoveredDial, !event.modifierFlags.contains(.control) else{return event}
            if event.momentumPhase.isEmpty && event.scrollingDeltaY != 0 {
                self.emit("wheel",[dial,event.scrollingDeltaY,event.hasPreciseScrollingDeltas] as [Any])
            }
            return nil
        }
        let t=Timer(timeInterval:0.024,repeats:true){ [weak self] _ in self?.pump() }
        RunLoop.main.add(t,forMode:.common)
    }
    func reset() {keys=0;buttons=0;queue=[]}
    func pump() {
        guard ready && !installing else{return}
        tick+=1
        if !active {
            reset();releaseAttempts=0;lcdReset=true;lcdNext=0;lcdPackets=[]
            if audio.requested {audio.stop()}
            if tick%20==0 { midi.connect();midi.send([]);emit("offline",midi.dest != 0) }
            return
        }
        if !lcdPackets.isEmpty {
            emit("lcd",lcdPackets)
            lcdPackets.removeAll(keepingCapacity:true)
        }
        if tick%2==0 {
            midi.send([0,UInt8(buttons&127),UInt8((buttons>>7)&127),UInt8(keys&127),UInt8((keys>>7)&127),UInt8((keys>>14)&127),UInt8((keys>>21)&127),audio.live ? 1 : 0])
        } else if releaseAttempts>0 {
            midi.send([6]); releaseAttempts-=1
            if releaseAttempts==0 {emit("notice","Release sent. Check the bank lights.")}
        } else if tick>=lcdNext && (queue.isEmpty || tick-lcdNext>=16) {
            // A busy FM-1 can miss single requests during LCD DMA or USB audio.
            // Keep several renewal opportunities inside the 2.4 s lease.
            midi.send([lcdReset ? 2 : 1],command:111)
            lcdReset=false;lcdNext=tick+8
        } else if !queue.isEmpty {midi.send(queue.removeFirst())}
        if tick%8==0 {emit("audio",audio.live ? "mac" : audio.requested ? "starting" : "device")}
    }
    func windowDidResignKey(_ notification:Notification){reset();emit("shift",false)}
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){ready=false;reset();audio.stop();webView.reload()}
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
    func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply {installing ? .terminateCancel : .terminateNow}
    func windowShouldClose(_ sender:NSWindow)->Bool {!installing}
    func applicationWillTerminate(_ n:Notification){reset();audio.stop();if active {midi.send([0,0,0,0,0,0,0,0])}}
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void) {
        let u=action.request.url
        if u?.scheme=="https",u?.host=="github.com" { NSWorkspace.shared.open(u!) }
        decisionHandler(u?.isFileURL==true && u?.lastPathComponent=="index.html" ? .allow : .cancel)
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.frameInfo.isMainFrame,let m=message.body as? [String:Any],let type=m["type"] as? String else{return}
        let a=m["v"] as? [Int] ?? []
        switch type {
        case "ready": ready=true;lcdReset=true;lcdNext=0;list();midi.send([])
        case "redraw": lcdReset=true;lcdNext=0
        case "refresh": list()
        case "mask" where a.count==2 && active: buttons=a[0]&16383;keys=a[1]&0x7ffffff
        case "release" where active:
            queue.removeAll();keys=0;buttons=0;releaseAttempts=12
        case "command" where active && !a.isEmpty && a.count<=5 && a.allSatisfy({$0>=0 && $0<128}):
            let bytes=a.map{UInt8($0)}
            if [2,3,7].contains(a[0]) {
                let prefix=bytes.prefix(a[0]==3 ? 3 : 2)
                queue.removeAll{$0.starts(with:prefix)}
            }
            // Merge fast relative turns rather than playing a backlog of
            // stale detents after the user stopped scrolling.
            if bytes.count==3, bytes[0]==1, let tail=queue.last,
               tail.count==3, tail[0]==1, tail[1]==bytes[1] {
                queue.removeLast()
                let sum=Int(tail[2])+Int(bytes[2])-128
                let cap=bytes[1]<3 ? 1 : 20
                if sum != 0 {queue.append([1,bytes[1],UInt8(64+min(cap,max(-cap,sum)))])}
            } else if queue.count<80 {queue.append(bytes)}
        case "audio" where active:
            if audio.requested {audio.stop()} else {audio.start{self.emit("notice",$0)}}
        case "hover": hoveredDial=a.first
        case "gain" where a.count==1:
            audio.gain=Float(min(100,max(0,a[0])))/100
            if audio.requested {audio.preview.volume=audio.gain}
        case "import": addFile()
        case "install": if let name=m["v"] as? String {install(name)}
        case "folder": NSWorkspace.shared.open(library)
        case "backups": NSWorkspace.shared.open(FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Documents/M-Flasher/backups"))
        default: break
        }
    }
    var files:[URL] {
        ((try? FileManager.default.contentsOfDirectory(at:library,includingPropertiesForKeys:nil)) ?? []).filter{$0.pathExtension.lowercased()=="fwsc"}.sorted{$0.lastPathComponent<$1.lastPathComponent}
    }
    func list(){
        try? FileManager.default.createDirectory(at:library,withIntermediateDirectories:true)
        emit("library",files.map{$0.lastPathComponent})
    }
    func addFile(){
        let p=NSOpenPanel(); p.allowedContentTypes=[UTType(filenameExtension:"fwsc")!]
        guard p.runModal() == .OK, let u=p.url else{return}
        do{ try FileManager.default.copyItem(at:u,to:library.appendingPathComponent(u.lastPathComponent));list() }
        catch{emit("notice",error.localizedDescription)}
    }
    func install(_ name:String) {
        guard !installing,let file=files.first(where:{$0.lastPathComponent==name}) else {list();return}
        let alert=NSAlert()
        alert.messageText="Replace the firmware on your FM-1?"
        alert.informativeText="Install \(file.lastPathComponent)? This can erase projects and remove the Eclipse link. Back up the whole device with M-Flasher first. Use one USB-connected FM-1 and keep it powered throughout."
        alert.addButton(withTitle:"Cancel");alert.addButton(withTitle:"Install firmware")
        guard alert.runModal() == .alertSecondButtonReturn else{return}
        reset();audio.stop();installing=true;emit("install","Writing firmware… Keep USB connected.")
        let proc=Process(),pipe=Pipe()
        proc.executableURL=root.appendingPathComponent("build/venv/bin/python")
        proc.arguments=[root.appendingPathComponent("tools/fm1_install.py").path,file.path,"--yes"]
        proc.standardOutput=pipe;proc.standardError=pipe
        do {
            try proc.run()
            DispatchQueue.global().async {
                let log=pipe.fileHandleForReading.readDataToEndOfFile()
                proc.waitUntilExit()
                DispatchQueue.main.async {
                    self.installing=false;self.midi.connect()
                    self.emit("install",proc.terminationStatus==0 ? "Firmware installed and verified." : String(decoding:log.suffix(450),as:UTF8.self))
                }
            }
        } catch {installing=false;emit("install","Run from the built repository with its Python environment. "+error.localizedDescription)}
    }
}
let app=NSApplication.shared
let delegate=App()
app.setActivationPolicy(.regular);app.delegate=delegate
app.run()
