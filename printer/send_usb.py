#!/usr/bin/env python3
"""Send raw ESC/POS bytes to a USB thermal printer via libusb (macOS / Linux)."""
import ctypes
import glob
import json
import sys


class LibusbEndpointDescriptor(ctypes.Structure):
    _fields_ = [
        ("bLength", ctypes.c_uint8),
        ("bDescriptorType", ctypes.c_uint8),
        ("bEndpointAddress", ctypes.c_uint8),
        ("bmAttributes", ctypes.c_uint8),
        ("wMaxPacketSize", ctypes.c_uint16),
        ("bInterval", ctypes.c_uint8),
        ("bRefresh", ctypes.c_uint8),
        ("bSynchAddress", ctypes.c_uint8),
        ("extra", ctypes.c_void_p),
        ("extra_length", ctypes.c_int),
    ]


class LibusbInterfaceDescriptor(ctypes.Structure):
    _fields_ = [
        ("bLength", ctypes.c_uint8),
        ("bDescriptorType", ctypes.c_uint8),
        ("bInterfaceNumber", ctypes.c_uint8),
        ("bAlternateSetting", ctypes.c_uint8),
        ("bNumEndpoints", ctypes.c_uint8),
        ("bInterfaceClass", ctypes.c_uint8),
        ("bInterfaceSubClass", ctypes.c_uint8),
        ("bInterfaceProtocol", ctypes.c_uint8),
        ("iInterface", ctypes.c_uint8),
        ("endpoint", ctypes.POINTER(LibusbEndpointDescriptor)),
        ("extra", ctypes.c_void_p),
        ("extra_length", ctypes.c_int),
    ]


class LibusbInterface(ctypes.Structure):
    _fields_ = [
        ("altsetting", ctypes.POINTER(LibusbInterfaceDescriptor)),
        ("num_altsetting", ctypes.c_int),
    ]


class LibusbConfigDescriptor(ctypes.Structure):
    _fields_ = [
        ("bLength", ctypes.c_uint8),
        ("bDescriptorType", ctypes.c_uint8),
        ("wTotalLength", ctypes.c_uint16),
        ("bNumInterfaces", ctypes.c_uint8),
        ("bConfigurationValue", ctypes.c_uint8),
        ("iConfiguration", ctypes.c_uint8),
        ("bmAttributes", ctypes.c_uint8),
        ("MaxPower", ctypes.c_uint8),
        ("interface", ctypes.POINTER(LibusbInterface)),
        ("extra", ctypes.c_void_p),
        ("extra_length", ctypes.c_int),
    ]


class LibusbDeviceDescriptor(ctypes.Structure):
    _fields_ = [
        ("bLength", ctypes.c_uint8),
        ("bDescriptorType", ctypes.c_uint8),
        ("bcdUSB", ctypes.c_uint16),
        ("bDeviceClass", ctypes.c_uint8),
        ("bDeviceSubClass", ctypes.c_uint8),
        ("bDeviceProtocol", ctypes.c_uint8),
        ("bMaxPacketSize0", ctypes.c_uint8),
        ("idVendor", ctypes.c_uint16),
        ("idProduct", ctypes.c_uint16),
        ("bcdDevice", ctypes.c_uint16),
        ("iManufacturer", ctypes.c_uint8),
        ("iProduct", ctypes.c_uint8),
        ("iSerialNumber", ctypes.c_uint8),
        ("bNumConfigurations", ctypes.c_uint8),
    ]


def load_libusb():
    candidates = (
        glob.glob("/opt/homebrew/lib/libusb-1.0*.dylib")
        + glob.glob("/usr/local/lib/libusb-1.0*.dylib")
        + glob.glob("/usr/lib/*/libusb-1.0.so*")
    )
    if not candidates:
        raise RuntimeError("libusb-1.0 not installed (brew install libusb)")
    lib = ctypes.CDLL(candidates[0])
    lib.libusb_get_device_list.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.POINTER(ctypes.c_void_p))]
    lib.libusb_get_device_list.restype = ctypes.c_ssize_t
    lib.libusb_free_device_list.argtypes = [ctypes.POINTER(ctypes.c_void_p), ctypes.c_int]
    lib.libusb_get_device_descriptor.argtypes = [ctypes.c_void_p, ctypes.POINTER(LibusbDeviceDescriptor)]
    lib.libusb_get_active_config_descriptor.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.POINTER(LibusbConfigDescriptor))]
    lib.libusb_free_config_descriptor.argtypes = [ctypes.POINTER(LibusbConfigDescriptor)]
    lib.libusb_open.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_void_p)]
    lib.libusb_close.argtypes = [ctypes.c_void_p]
    lib.libusb_claim_interface.argtypes = [ctypes.c_void_p, ctypes.c_int]
    lib.libusb_release_interface.argtypes = [ctypes.c_void_p, ctypes.c_int]
    lib.libusb_bulk_transfer.argtypes = [
        ctypes.c_void_p, ctypes.c_uint8, ctypes.c_char_p, ctypes.c_int, ctypes.POINTER(ctypes.c_int), ctypes.c_uint
    ]
    lib.libusb_exit.argtypes = [ctypes.c_void_p]
    return lib


def find_usb_printer(lib, ctx):
    devs = ctypes.POINTER(ctypes.c_void_p)()
    count = lib.libusb_get_device_list(ctx, ctypes.byref(devs))
    if count < 0:
        return None
    try:
        for i in range(count):
            dev = devs[i]
            desc = LibusbDeviceDescriptor()
            if lib.libusb_get_device_descriptor(dev, ctypes.byref(desc)) != 0:
                continue
            cfg = ctypes.POINTER(LibusbConfigDescriptor)()
            if lib.libusb_get_active_config_descriptor(dev, ctypes.byref(cfg)) != 0:
                continue
            try:
                for j in range(cfg.contents.bNumInterfaces):
                    alt = cfg.contents.interface[j].altsetting[0]
                    # USB Printer Class = 7
                    if alt.bInterfaceClass == 7:
                        for k in range(alt.bNumEndpoints):
                            ep = alt.endpoint[k]
                            if (ep.bEndpointAddress & 0x80) == 0 and (ep.bmAttributes & 0x03) == 2:
                                return {
                                    "dev": dev,
                                    "vid": desc.idVendor,
                                    "pid": desc.idProduct,
                                    "iface": alt.bInterfaceNumber,
                                    "ep": ep.bEndpointAddress,
                                }
            finally:
                lib.libusb_free_config_descriptor(cfg)
    finally:
        pass
    lib.libusb_free_device_list(devs, 1)
    return None


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "--detect"
    lib = load_libusb()
    ctx = ctypes.c_void_p()
    if lib.libusb_init(ctypes.byref(ctx)) != 0:
        print(json.dumps({"found": False, "error": "libusb_init failed"}))
        return 1

    try:
        devs = ctypes.POINTER(ctypes.c_void_p)()
        count = lib.libusb_get_device_list(ctx, ctypes.byref(devs))
        target = None
        if count >= 0:
            for i in range(count):
                dev = devs[i]
                desc = LibusbDeviceDescriptor()
                if lib.libusb_get_device_descriptor(dev, ctypes.byref(desc)) != 0:
                    continue
                cfg = ctypes.POINTER(LibusbConfigDescriptor)()
                if lib.libusb_get_active_config_descriptor(dev, ctypes.byref(cfg)) != 0:
                    continue
                try:
                    for j in range(cfg.contents.bNumInterfaces):
                        alt = cfg.contents.interface[j].altsetting[0]
                        if alt.bInterfaceClass == 7:
                            for k in range(alt.bNumEndpoints):
                                ep = alt.endpoint[k]
                                if (ep.bEndpointAddress & 0x80) == 0 and (ep.bmAttributes & 0x03) == 2:
                                    target = {
                                        "dev": dev,
                                        "vid": f"0x{desc.idVendor:04X}",
                                        "pid": f"0x{desc.idProduct:04X}",
                                        "iface": alt.bInterfaceNumber,
                                        "ep": ep.bEndpointAddress,
                                    }
                                    break
                        if target:
                            break
                finally:
                    lib.libusb_free_config_descriptor(cfg)
                if target:
                    break

        if mode == "--detect":
            if count >= 0:
                lib.libusb_free_device_list(devs, 1)
            if not target:
                print(json.dumps({"found": False, "error": "No USB thermal printer detected"}))
                return 0
            print(json.dumps({"found": True, "vid": target["vid"], "pid": target["pid"]}))
            return 0

        if not target:
            if count >= 0:
                lib.libusb_free_device_list(devs, 1)
            print(json.dumps({"ok": False, "error": "No USB thermal printer detected"}))
            return 1

        payload = open(mode, "rb").read()
        handle = ctypes.c_void_p()
        rc = lib.libusb_open(target["dev"], ctypes.byref(handle))
        if rc != 0:
            lib.libusb_free_device_list(devs, 1)
            print(json.dumps({"ok": False, "error": f"Could not open USB printer ({rc})"}))
            return 1

        try:
            rc = lib.libusb_claim_interface(handle, target["iface"])
            if rc != 0:
                print(json.dumps({"ok": False, "error": f"USB printer busy ({rc})"}))
                return 1
            try:
                sent = 0
                for offset in range(0, len(payload), 2048):
                    part = payload[offset:offset + 2048]
                    tx = ctypes.c_int(0)
                    tr = lib.libusb_bulk_transfer(handle, target["ep"], part, len(part), ctypes.byref(tx), 15000)
                    if tr != 0:
                        print(json.dumps({"ok": False, "error": f"USB write failed ({tr}) at byte {offset}"}))
                        return 1
                    sent += tx.value
            finally:
                lib.libusb_release_interface(handle, target["iface"])
        finally:
            lib.libusb_close(handle)
            lib.libusb_free_device_list(devs, 1)

        print(json.dumps({"ok": True, "bytes": sent, "vid": target["vid"], "pid": target["pid"]}))
        return 0
    finally:
        lib.libusb_exit(ctx)


if __name__ == "__main__":
    sys.exit(main())
