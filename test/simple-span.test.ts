import assert from "node:assert/strict";
import { test } from "node:test";
import { ExportTraceServiceRequest } from "../src/proto/collector/trace/v1/trace_service";
import { Span_Event } from "../src/proto/trace/v1/trace";
import { traceServiceRequestToSimpleSpans } from "../src/simple-span";

const START = 1_700_000_000_000_000_000n;

const requestWithEvents = (events: Span_Event[]): ExportTraceServiceRequest =>
  ({
    resourceSpans: [
      {
        resource: {
          attributes: [{ key: "service.name", value: { stringValue: "svc" } }],
        },
        scopeSpans: [
          {
            scope: { name: "scope" },
            spans: [
              {
                traceId: new Uint8Array(16).fill(1),
                spanId: new Uint8Array(8).fill(2),
                parentSpanId: new Uint8Array(0),
                name: "op",
                kind: 1,
                startTimeUnixNano: START,
                endTimeUnixNano: START + 2_000_000n,
                attributes: [],
                events,
                links: [],
              },
            ],
          },
        ],
      },
    ],
  }) as unknown as ExportTraceServiceRequest;

test("span with an exception event keeps it, with flattened attributes", () => {
  const [span] = traceServiceRequestToSimpleSpans(
    requestWithEvents([
      {
        name: "exception",
        timeUnixNano: START + 1_000_000n,
        attributes: [
          { key: "exception.type", value: { stringValue: "ValueError" } },
          { key: "exception.message", value: { stringValue: "bad input" } },
          { key: "exception.stacktrace", value: { stringValue: "Traceback..." } },
        ],
        droppedAttributesCount: 0,
      },
    ])
  );
  assert.deepEqual(span.events, [
    {
      name: "exception",
      time: "2023-11-14T22:13:20.001000000Z",
      attributes: {
        "exception.type": "ValueError",
        "exception.message": "bad input",
        "exception.stacktrace": "Traceback...",
      },
    },
  ]);
  assert.equal(span.startTime, "2023-11-14T22:13:20.000000000Z");
});

test("span without events keeps its original JSON shape", () => {
  const [span] = traceServiceRequestToSimpleSpans(requestWithEvents([]));
  assert.equal("events" in span, false);
  assert.equal("events" in JSON.parse(JSON.stringify(span)), false);
});
