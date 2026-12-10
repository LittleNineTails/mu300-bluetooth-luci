#!/usr/bin/python3
"""Expose the router's own battery level as the standard BLE Battery Service."""
import asyncio
from pathlib import Path

from dbus_fast import BusType, Variant
from dbus_fast.aio import MessageBus
from dbus_fast.constants import PropertyAccess
from dbus_fast.service import ServiceInterface, method, dbus_property

BLUEZ = "org.bluez"
ADAPTER = "/org/bluez/hci0"
APP = "/org/mu300/ble"
SERVICE = APP + "/service0"
CHAR = SERVICE + "/char0"
ADVERTISEMENT = "/org/mu300/battery_advertisement"
SERVICE_IFACE = "org.bluez.GattService1"
CHAR_IFACE = "org.bluez.GattCharacteristic1"
CAPACITY = Path("/sys/class/power_supply/sc27xx-fgu/capacity")


def read_level():
    try:
        value = int(CAPACITY.read_text().strip())
        return max(0, min(100, value))
    except (OSError, ValueError):
        return 0


class BatteryAdvertisement(ServiceInterface):
    def __init__(self):
        super().__init__("org.bluez.LEAdvertisement1")

    @dbus_property(access=PropertyAccess.READ)
    def Type(self) -> "s":
        return "peripheral"

    @dbus_property(access=PropertyAccess.READ)
    def ServiceUUIDs(self) -> "as":
        return ["0000180f-0000-1000-8000-00805f9b34fb"]

    @dbus_property(access=PropertyAccess.READ)
    def LocalName(self) -> "s":
        return "MU300-Battery"

    @method()
    def Release(self):
        pass


class Application(ServiceInterface):
    def __init__(self):
        super().__init__("org.freedesktop.DBus.ObjectManager")

    @method()
    def GetManagedObjects(self) -> "a{oa{sa{sv}}}":
        return {
            SERVICE: {
                SERVICE_IFACE: {
                    "UUID": Variant("s", "0000180f-0000-1000-8000-00805f9b34fb"),
                    "Primary": Variant("b", True),
                    "Includes": Variant("ao", []),
                }
            },
            CHAR: {
                CHAR_IFACE: {
                    "UUID": Variant("s", "00002a19-0000-1000-8000-00805f9b34fb"),
                    "Service": Variant("o", SERVICE),
                    "Flags": Variant("as", ["read", "notify"]),
                    "Value": Variant("ay", bytes([read_level()])),
                }
            },
        }


class BatteryService(ServiceInterface):
    def __init__(self):
        super().__init__(SERVICE_IFACE)

    @dbus_property(access=PropertyAccess.READ)
    def UUID(self) -> "s":
        return "0000180f-0000-1000-8000-00805f9b34fb"

    @dbus_property(access=PropertyAccess.READ)
    def Primary(self) -> "b":
        return True

    @dbus_property(access=PropertyAccess.READ)
    def Includes(self) -> "ao":
        return []


class BatteryLevel(ServiceInterface):
    def __init__(self):
        super().__init__(CHAR_IFACE)
        self.value = bytes([read_level()])
        self.notifying = False

    @dbus_property(access=PropertyAccess.READ)
    def UUID(self) -> "s":
        return "00002a19-0000-1000-8000-00805f9b34fb"

    @dbus_property(access=PropertyAccess.READ)
    def Service(self) -> "o":
        return SERVICE

    @dbus_property(access=PropertyAccess.READ)
    def Flags(self) -> "as":
        return ["read", "notify"]

    @dbus_property(access=PropertyAccess.READ)
    def Value(self) -> "ay":
        return self.value

    @method()
    def ReadValue(self, options: "a{sv}") -> "ay":
        self.value = bytes([read_level()])
        return self.value

    @method()
    def StartNotify(self):
        self.notifying = True

    @method()
    def StopNotify(self):
        self.notifying = False

    async def poll(self):
        while True:
            await asyncio.sleep(30)
            new_value = bytes([read_level()])
            if new_value != self.value:
                self.value = new_value
                if self.notifying:
                    self.emit_properties_changed({"Value": self.value})


async def main():
    bus = await MessageBus(bus_type=BusType.SYSTEM).connect()
    application = Application()
    battery_service = BatteryService()
    battery_level = BatteryLevel()
    bus.export(APP, application)
    bus.export(SERVICE, battery_service)
    bus.export(CHAR, battery_level)

    introspection = await bus.introspect(BLUEZ, ADAPTER)
    adapter = bus.get_proxy_object(BLUEZ, ADAPTER, introspection)
    manager = adapter.get_interface("org.bluez.GattManager1")
    await manager.call_register_application(APP, {})
    bus.export(ADVERTISEMENT, BatteryAdvertisement())
    advertising = adapter.get_interface("org.bluez.LEAdvertisingManager1")
    await advertising.call_register_advertisement(ADVERTISEMENT, {})
    print("Registered BLE Battery Service (0x180F) and advertisement", flush=True)
    await battery_level.poll()


if __name__ == "__main__":
    asyncio.run(main())
