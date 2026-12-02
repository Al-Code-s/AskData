import json
import sys

import pandas as pd
import pyreadstat

data = json.loads(sys.stdin.buffer.read().decode("utf-8"))
frame = pd.DataFrame(data["values"], columns=data["headers"])
labels = {"GENERATED": {0: "受访者", 1: "系统生成"}}
column_labels = {"RESPONSE_ID": "答卷编号", "SUBMITTED_AT": "提交时间（UTC）", "GENERATED": "答卷来源"}
frame["GENERATED"] = pd.to_numeric(frame["GENERATED"])
for field in data["fields"]:
    name = field["name"]
    column_labels[name] = field["label"].encode("utf-8")[:240].decode("utf-8", errors="ignore")
    if field["labels"] is not None:
        frame[name] = pd.to_numeric(frame[name])
        labels[name] = {int(key): value.encode("utf-8")[:110].decode("utf-8", errors="ignore")
                        for key, value in field["labels"].items()}
pyreadstat.write_sav(frame, sys.argv[1], column_labels=column_labels, variable_value_labels=labels)
