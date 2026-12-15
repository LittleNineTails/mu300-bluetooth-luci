#!/usr/bin/python3
"""Minimal Hands-Free (HF) profile so phones treat U30 as a headset and keep the link."""
import asyncio
import os
import threading

from dbus_fast import BusType, Variant
from dbus_fast.aio import MessageBus
from dbus_fast.service import ServiceInterface, method

PROFILE = "/org/mu300/hfp"
UUID = "0000111e-0000-1000-8000-00805f9b34fb"
# Hands-Free record (profile id 0x111e, version 1.7). BlueZ adds the RFCOMM protocol descriptor.
RECORD = """<?xml version="1.0" encoding="UTF-8" ?>
<record>
  <attribute id="0x0001"><sequence><uuid value="0x111e"/></sequence></attribute>
  <attribute id="0x0004"><sequence><sequence><uuid value="0x0100"/><uint16 value="0x0107"/></sequence></sequence></attribute>
  <attribute id="0x0005"><sequence><uuid value="0x1002"/></sequence></attribute>
  <attribute id="0x0009"><sequence><sequence><uuid value="0x111e"/><uint16 value="0x0107"/></sequence></sequence></attribute>
  <attribute id="0x0100"><string value="MU300 Hands-Free"/></attribute>
  <attribute id="0x0311"><uint16 value="0x004f"/></attribute>
</record>"""


class Session:
    def __init__(self, device, fd):
        self.device = device
        self.fd = fd
        self.stop = False
        os.set_blocking(fd, False)
        threading.Thread(target=self.loop, daemon=True).start()

    def send(self, text):
        try:
            os.write(self.fd, text.encode("ascii"))
        except OSError as exc:
            print("HFP write failed:", exc, flush=True)

    def init(self):
        # Basic HF startup: feature exchange, indicators, event reporting.
        self.send("AT+BRSF=159\r")
        self.send("AT+CIND=?\r")
        self.send("AT+CIND?\r")
        self.send("AT+CMER=3,0,0,1\r")
        self.send("AT+CHLD=?\r")

    def loop(self):
        buf = b""
        started = False
        while not self.stop:
            try:
                data = os.read(self.fd, 512)
            except BlockingIOError:
                import time
                time.sleep(0.1)
                continue
            except OSError:
                break
            if not data:
                break
            buf += data
            while b"\r" in buf or b"\n" in buf:
                sep = min([x for x in (buf.find(b"\r"), buf.find(b"\n")) if x >= 0])
                line, buf = buf[:sep], buf[sep + 1:]
                if not line:
                    continue
                text = line.decode("ascii", "replace")
                print("HFP <-", text, flush=True)
                if not started and text.startswith("+BRSF:"):
                    started = True
            # keep the socket read loop responsive
        try:
            os.close(self.fd)
        except OSError:
            pass
        print("HFP session closed", self.device, flush=True)

    def close(self):
        self.stop = True


class Profile(ServiceInterface):
    def __init__(self):
        super().__init__("org.bluez.Profile1")
        self.sessions = {}

    @method()
    def NewConnection(self, device: "o", fd: "h", options: "a{sv}"):
        print("HFP NewConnection", device, flush=True)
        s = Session(device, fd)
        self.sessions[device] = s
        s.init()

    @method()
    def RequestDisconnection(self, device: "o"):
        print("HFP RequestDisconnection", device, flush=True)
        s = self.sessions.pop(device, None)
        if s:
            s.close()

    @method()
    def Release(self):
        print("HFP Release", flush=True)


async def main():
    bus = await MessageBus(bus_type=BusType.SYSTEM, negotiate_unix_fd=True).connect()
    profile = Profile()
    bus.export(PROFILE, profile)
    intro = await bus.introspect("org.bluez", "/org/bluez")
    obj = bus.get_proxy_object("org.bluez", "/org/bluez", intro)
    manager = obj.get_interface("org.bluez.ProfileManager1")
    options = {
        "Name": Variant("s", "MU300 Hands-Free"),
        "Role": Variant("s", "server"),
        "RequireAuthentication": Variant("b", True),
        "RequireAuthorization": Variant("b", False),
        "AutoConnect": Variant("b", True),
        "Record": Variant("s", RECORD),
    }
    await manager.call_register_profile(PROFILE, UUID, options)
    print("HFP profile registered", flush=True)
    await bus.wait_for_disconnect()


if __name__ == "__main__":
    asyncio.run(main())
