"""Validate a STIX 2.1 bundle JSON file (uses stix2 / stix2validator if installed, plus strict built-in schema checks)."""

import json
import re
import sys

UUID_RE = re.compile(r"^[a-z0-9-]+--[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
TS_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$")
ALLOWED_BUNDLE_KEYS = {"type", "id", "objects"}


def validate_bundle(bundle: dict) -> list[str]:
    errors: list[str] = []
    if not isinstance(bundle, dict):
        return ["Bundle root must be a JSON object"]
    if bundle.get("type") != "bundle":
        errors.append(f"Invalid bundle.type: {bundle.get('type')!r}")
    if not UUID_RE.match(str(bundle.get("id", ""))) or not str(bundle.get("id", "")).startswith("bundle--"):
        errors.append(f"Invalid bundle.id: {bundle.get('id')!r}")
    extra = set(bundle.keys()) - ALLOWED_BUNDLE_KEYS
    if extra:
        errors.append(f"Unexpected keys on STIX 2.1 bundle root: {sorted(extra)}")
    objs = bundle.get("objects")
    if not isinstance(objs, list) or len(objs) == 0:
        errors.append("bundle.objects must be a non-empty list")
        return errors

    ids = set()
    for idx, obj in enumerate(objs):
        if not isinstance(obj, dict):
            errors.append(f"objects[{idx}] must be an object")
            continue
        oid = str(obj.get("id", ""))
        otype = str(obj.get("type", ""))
        if not otype or not oid.startswith(f"{otype}--") or not UUID_RE.match(oid):
            errors.append(f"objects[{idx}] invalid type/id: {otype!r} / {oid!r}")
        if obj.get("spec_version") != "2.1":
            errors.append(f"objects[{idx}] ({oid}) missing spec_version '2.1'")
        ids.add(oid)
        if otype in {"identity", "indicator", "attack-pattern", "observed-data"}:
            for tf in ("created", "modified"):
                if not TS_RE.match(str(obj.get(tf, ""))):
                    errors.append(f"{oid} invalid {tf} timestamp: {obj.get(tf)!r}")
        if otype == "indicator":
            if not obj.get("pattern") or obj.get("pattern_type") != "stix":
                errors.append(f"{oid} missing valid STIX pattern")
            if not TS_RE.match(str(obj.get("valid_from", ""))):
                errors.append(f"{oid} invalid valid_from timestamp")
        if otype == "observed-data":
            if not obj.get("object_refs") or not isinstance(obj.get("object_refs"), list):
                errors.append(f"{oid} must include non-empty object_refs in STIX 2.1")

    # Optional external library validation if present
    try:
        import stix2
        stix2.parse(bundle, allow_custom=False)
    except ImportError:
        pass
    except Exception as exc:
        errors.append(f"stix2.parse failed: {exc}")

    try:
        from stix2validator import validate_instance
        res = validate_instance(bundle)
        if not res.is_valid:
            for e in res.errors:
                errors.append(f"stix2-validator: {e}")
    except ImportError:
        pass

    return errors


def main():
    if len(sys.argv) < 2:
        data = json.load(sys.stdin)
    else:
        with open(sys.argv[1], "r", encoding="utf-8") as f:
            data = json.load(f)
    errs = validate_bundle(data)
    if errs:
        for e in errs:
            print(f"ERROR: {e}", file=sys.stderr)
        sys.exit(1)
    print(f"STIX 2.1 VALID ({len(data.get('objects', []))} objects)")


if __name__ == "__main__":
    main()
