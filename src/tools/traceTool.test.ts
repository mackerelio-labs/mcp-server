import { beforeEach, describe, it, expect } from "vitest";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { setupClient } from "../__tests__/setupClient.js";
import { setupServer } from "../__tests__/setupServer.js";
import { TraceTool } from "./traceTool.js";
import { mswServer } from "../mocks/server.js";
import { HttpResponse, http } from "msw";
import { MackerelClient } from "../client.js";
import { MACKEREL_BASE_URL } from "../__tests__/mackerelClient.js";

describe("Trace Tool", () => {
  const mackerelClient = new MackerelClient(MACKEREL_BASE_URL, "test-api");
  const traceTool = new TraceTool(mackerelClient);

  beforeEach(() => mackerelClient.clearCache());

  describe("listTraces", () => {
    const mockListTracesData = {
      results: [
        {
          traceId: "abc123def456abc123def456abc12345",
          serviceName: "my-service",
          serviceNamespace: "production",
          environment: "prod",
          title: "HTTP GET /api/users",
          traceStartAt: 1700000000,
          traceLatencyMillis: 150,
          serviceStartAt: 1700000001,
          serviceLatencyMillis: 140,
        },
        {
          traceId: "def456abc123def456abc123def45678",
          serviceName: "my-service",
          serviceNamespace: "production",
          environment: "prod",
          title: "HTTP POST /api/orders",
          traceStartAt: 1700000100,
          traceLatencyMillis: 250,
          serviceStartAt: 1700000101,
          serviceLatencyMillis: 240,
        },
      ],
      hasNextPage: false,
    };

    it("should retrieve traces with required parameters", async () => {
      mswServer.use(
        http.post(MACKEREL_BASE_URL + "/api/v0/traces", async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          expect(body.serviceName).toBe("my-service");
          expect(body.from).toBe(1700000000);
          expect(body.to).toBe(1700001800);
          return HttpResponse.json(mockListTracesData);
        }),
      );

      const server = setupServer(
        "list_traces",
        { inputSchema: TraceTool.ListTracesToolInput.shape },
        traceTool.listTraces,
      );
      const { client } = await setupClient(server);

      const result = await client.callTool({
        name: "list_traces",
        arguments: {
          serviceName: "my-service",
          from: 1700000000,
          to: 1700001800,
        },
      });

      expect(result).toEqual({
        content: [
          {
            type: "text",
            text: JSON.stringify(mockListTracesData),
          },
        ],
      });
    });

    it("should work with optional parameters", async () => {
      mswServer.use(
        http.post(MACKEREL_BASE_URL + "/api/v0/traces", async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          expect(body.serviceName).toBe("my-service");
          expect(body.from).toBe(1700000000);
          expect(body.to).toBe(1700001800);
          expect(body.serviceNamespace).toBe("production");
          expect(body.environment).toBe("prod");
          expect(body.version).toBe("v1.2.3");
          expect(body.traceId).toBe("abc123def456abc123def456abc12345");
          expect(body.spanName).toBe("HTTP GET /api/users");
          expect(body.minLatencyMillis).toBe(100);
          expect(body.maxLatencyMillis).toBe(1000);
          expect(body.page).toBe(2);
          expect(body.perPage).toBe(50);
          expect(body.order).toEqual({ column: "LATENCY", direction: "DESC" });
          return HttpResponse.json(mockListTracesData);
        }),
      );

      const server = setupServer(
        "list_traces",
        { inputSchema: TraceTool.ListTracesToolInput.shape },
        traceTool.listTraces,
      );
      const { client } = await setupClient(server);

      const result = await client.callTool({
        name: "list_traces",
        arguments: {
          serviceName: "my-service",
          from: 1700000000,
          to: 1700001800,
          serviceNamespace: "production",
          environment: "prod",
          version: "v1.2.3",
          traceId: "abc123def456abc123def456abc12345",
          spanName: "HTTP GET /api/users",
          minLatencyMillis: 100,
          maxLatencyMillis: 1000,
          page: 2,
          perPage: 50,
          order: { column: "LATENCY", direction: "DESC" },
        },
      });

      expect(result).toEqual({
        content: [
          {
            type: "text",
            text: JSON.stringify(mockListTracesData),
          },
        ],
      });
    });

    it("should work with attribute filters", async () => {
      mswServer.use(
        http.post(MACKEREL_BASE_URL + "/api/v0/traces", async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          expect(body.attributes).toEqual([
            {
              key: "http.method",
              value: "GET",
              type: "string",
              operator: "EQ",
            },
          ]);
          expect(body.resourceAttributes).toEqual([
            {
              key: "service.version",
              value: "1.0.0",
              type: "string",
              operator: "EQ",
            },
          ]);
          return HttpResponse.json(mockListTracesData);
        }),
      );

      const server = setupServer(
        "list_traces",
        { inputSchema: TraceTool.ListTracesToolInput.shape },
        traceTool.listTraces,
      );
      const { client } = await setupClient(server);

      const result = await client.callTool({
        name: "list_traces",
        arguments: {
          serviceName: "my-service",
          from: 1700000000,
          to: 1700001800,
          attributes: [
            {
              key: "http.method",
              value: "GET",
              type: "string",
              operator: "EQ",
            },
          ],
          resourceAttributes: [
            {
              key: "service.version",
              value: "1.0.0",
              type: "string",
              operator: "EQ",
            },
          ],
        },
      });

      expect(result).toEqual({
        content: [
          {
            type: "text",
            text: JSON.stringify(mockListTracesData),
          },
        ],
      });
    });

    it("should handle issue fingerprint filter", async () => {
      mswServer.use(
        http.post(MACKEREL_BASE_URL + "/api/v0/traces", async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          expect(body.issueFingerprint).toBe("issue-fingerprint-123");
          return HttpResponse.json(mockListTracesData);
        }),
      );

      const server = setupServer(
        "list_traces",
        { inputSchema: TraceTool.ListTracesToolInput.shape },
        traceTool.listTraces,
      );
      const { client } = await setupClient(server);

      const result = await client.callTool({
        name: "list_traces",
        arguments: {
          serviceName: "my-service",
          from: 1700000000,
          to: 1700001800,
          issueFingerprint: "issue-fingerprint-123",
        },
      });

      expect(result).toEqual({
        content: [
          {
            type: "text",
            text: JSON.stringify(mockListTracesData),
          },
        ],
      });
    });
  });
  const mockTraceData = {
    spans: [
      {
        traceId: "trace123",
        spanId: "span1",
        name: "HTTP GET /api/users",
        startTime: "2020-09-13T12:26:40.000Z",
        endTime: "2020-09-13T12:26:40.500Z",
        attributes: {
          "http.method": "GET",
          "http.url": "/api/users",
          "http.status_code": 200,
        },
        events: [
          {
            name: "request.start",
            timestamp: 1600000000100,
            attributes: { user_id: "12345" },
          },
        ],
        status: { code: "OK" },
        resource: { service: "user-service" },
        scope: { name: "http-tracer" },
      },
      {
        traceId: "trace123",
        spanId: "span2",
        name: "Database Query",
        startTime: "2020-09-13T12:26:40.200Z",
        endTime: "2020-09-13T12:26:40.800Z",
        attributes: {
          "db.statement": "SELECT * FROM users",
          "db.type": "postgresql",
        },
        events: [
          {
            name: "exception",
            timestamp: 1600000000300,
            attributes: {
              "exception.type": "DatabaseError",
              "exception.message": "Connection timeout",
            },
          },
        ],
        status: { code: "2", message: "Database connection failed" },
        resource: { service: "database-service" },
        scope: { name: "db-tracer" },
      },
      {
        traceId: "trace123",
        spanId: "span3",
        name: "Cache lookup",
        startTime: "2020-09-13T12:26:40.050Z",
        endTime: "2020-09-13T12:26:40.080Z",
        attributes: {
          "cache.key": "user:12345",
        },
        events: [],
        status: { code: "OK" },
        resource: { service: "cache-service" },
        scope: { name: "cache-tracer" },
      },
      {
        traceId: "trace123",
        spanId: "span4",
        name: "API call with error status",
        startTime: "2020-09-13T12:26:40.900Z",
        endTime: "2020-09-13T12:26:41.000Z",
        attributes: {
          "http.method": "POST",
          "http.status_code": 500,
        },
        events: [
          {
            name: "error.occurred",
            timestamp: 1600000000950,
            attributes: {
              "error.type": "InternalServerError",
              "error.message": "Server error occurred",
            },
          },
        ],
        status: { code: "2", message: "Internal server error" },
        resource: { service: "api-service" },
        scope: { name: "api-tracer" },
      },
    ],
  };

  it("should retrieve and optimize trace data with default settings", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () => {
        return HttpResponse.json(mockTraceData);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "trace123",
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.traceId).toBe("trace123");
    expect(responseData.summary.totalSpans).toBe(4);
    expect(responseData.summary.hasErrors).toBe(true);
    expect(responseData.summary.totalDuration).toBe(1000);
    expect(responseData.summary.pageInfo.totalPages).toBe(1);
    expect(responseData.summary.pageInfo.currentPage).toBe(1);
    expect(responseData.summary.pageInfo.hasNextPage).toBe(false);
    expect(responseData.summary.pageInfo.hasPrevPage).toBe(false);
    expect(responseData.spans).toHaveLength(4);

    // Check optimization: should include events but not attributes by default
    const spanWithEvents = responseData.spans.find(
      (s: any) => s.spanId === "span2",
    );
    expect(spanWithEvents.events).toBeDefined();
    expect(spanWithEvents.attributes).toBeUndefined();
    expect(spanWithEvents.hasError).toBe(true);
    expect(spanWithEvents.duration).toBe(600);
    expect(spanWithEvents.startTime).toBe("2020-09-13T12:26:40.200Z");
    expect(spanWithEvents.endTime).toBe("2020-09-13T12:26:40.800Z");
    expect(
      responseData.spans.map((span: { spanId: string }) => span.spanId),
    ).toEqual(["span2", "span1", "span4", "span3"]);
  });

  it("should filter spans by duration", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () => {
        return HttpResponse.json(mockTraceData);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "trace123",
        duration: 400,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.summary.totalSpans).toBe(4);
    expect(responseData.spans).toHaveLength(2);
    expect(responseData.summary.totalDuration).toBe(1000);

    // Should include the 500ms and 600ms spans, but not the 30ms cache span or 100ms API span
    const spanIds = responseData.spans.map((s: any) => s.spanId);
    expect(spanIds).toContain("span1");
    expect(spanIds).toContain("span2");
    expect(spanIds).not.toContain("span3");
    expect(spanIds).not.toContain("span4");
  });

  it.each([
    ["2020-09-13T12:26:40.000Z", "2020-09-13T12:26:40.000Z", 0],
    ["2020-09-13T21:26:40.000+09:00", "2020-09-13T12:26:40.125Z", 125],
  ])(
    "should calculate duration from %s to %s",
    async (startTime, endTime, expectedDuration) => {
      mswServer.use(
        http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () =>
          HttpResponse.json({
            spans: [{ ...mockTraceData.spans[0], startTime, endTime }],
          }),
        ),
      );

      const server = setupServer(
        "get_trace",
        { inputSchema: TraceTool.GetTraceToolInput.shape },
        traceTool.getTrace,
      );
      const { client } = await setupClient(server);
      const result = CallToolResultSchema.parse(
        await client.callTool({
          name: "get_trace",
          arguments: { traceId: "trace123", duration: expectedDuration },
        }),
      );
      const content = result.content[0];
      if (content.type !== "text") {
        throw new Error("Expected text content");
      }
      const responseData = JSON.parse(content.text);

      expect(responseData.summary.totalDuration).toBe(expectedDuration);
      expect(responseData.spans).toHaveLength(1);
      expect(responseData.spans[0].duration).toBe(expectedDuration);
      expect(responseData.spans[0].startTime).toBe(startTime);
      expect(responseData.spans[0].endTime).toBe(endTime);
    },
  );

  it.each(["startTime", "endTime"])(
    "should report invalid %s instead of returning null duration",
    async (field) => {
      mswServer.use(
        http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () =>
          HttpResponse.json({
            spans: [{ ...mockTraceData.spans[0], [field]: "invalid" }],
          }),
        ),
      );

      const server = setupServer(
        "get_trace",
        { inputSchema: TraceTool.GetTraceToolInput.shape },
        traceTool.getTrace,
      );
      const { client } = await setupClient(server);
      const result = CallToolResultSchema.parse(
        await client.callTool({
          name: "get_trace",
          arguments: { traceId: "trace123" },
        }),
      );

      expect(result.isError).toBe(true);
      const content = result.content[0];
      if (content.type !== "text") {
        throw new Error("Expected text content");
      }
      expect(content.text).toContain(
        "Invalid startTime or endTime for span span1",
      );
    },
  );

  it("should return only error spans when errorSpansOnly is true", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () => {
        return HttpResponse.json(mockTraceData);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "trace123",
        errorSpansOnly: true,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.summary.totalSpans).toBe(4);
    expect(responseData.spans).toHaveLength(1);
    expect(responseData.spans[0].spanId).toBe("span2");
    expect(responseData.spans[0].hasError).toBe(true);
  });

  it("should include attributes when requested", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () => {
        return HttpResponse.json(mockTraceData);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "trace123",
        includeAttributes: true,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    const spanWithAttributes = responseData.spans.find(
      (s: any) => s.spanId === "span1",
    );
    expect(spanWithAttributes.attributes).toBeDefined();
    expect(spanWithAttributes.attributes["http.method"]).toBe("GET");
  });

  it("should exclude events when requested", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () => {
        return HttpResponse.json(mockTraceData);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "trace123",
        includeEvents: false,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    responseData.spans.forEach((span: any) => {
      expect(span.events).toBeUndefined();
    });
  });

  it("should respect pagination limit", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () => {
        return HttpResponse.json(mockTraceData);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "trace123",
        limit: 2,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.summary.totalSpans).toBe(4);
    expect(responseData.spans).toHaveLength(2);
    expect(responseData.summary.pageInfo.totalPages).toBe(2);
    expect(responseData.summary.pageInfo.currentPage).toBe(1);
    expect(responseData.summary.pageInfo.hasNextPage).toBe(true);
    expect(responseData.summary.pageInfo.hasPrevPage).toBe(false);

    // Should prioritize error spans and then longest duration
    expect(responseData.spans[0].hasError).toBe(true); // Error span first
    expect(responseData.spans[0].spanId).toBe("span2");
  });

  it("should support pagination with offset", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () => {
        return HttpResponse.json(mockTraceData);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    // Get second page (offset=1, limit=1)
    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "trace123",
        limit: 1,
        offset: 1,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.summary.totalSpans).toBe(4);
    expect(responseData.spans).toHaveLength(1);
    expect(responseData.summary.pageInfo.totalPages).toBe(4);
    expect(responseData.summary.pageInfo.currentPage).toBe(2);
    expect(responseData.summary.pageInfo.hasNextPage).toBe(true);
    expect(responseData.summary.pageInfo.hasPrevPage).toBe(true);

    // Should get the second span in sorted order (span1 - 500ms duration)
    expect(responseData.spans[0].spanId).toBe("span1");
  });

  it("should handle pagination beyond available spans", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () => {
        return HttpResponse.json(mockTraceData);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    // Try to get page beyond available data
    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "trace123",
        limit: 10,
        offset: 100,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.summary.totalSpans).toBe(4);
    expect(responseData.spans).toHaveLength(0);
    expect(responseData.summary.pageInfo.totalPages).toBe(1);
    expect(responseData.summary.pageInfo.currentPage).toBe(11);
    expect(responseData.summary.pageInfo.hasNextPage).toBe(false);
    expect(responseData.summary.pageInfo.hasPrevPage).toBe(true);
  });

  it("should combine filtering and pagination correctly", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/trace123", () => {
        return HttpResponse.json(mockTraceData);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    // Filter by duration >= 400ms and paginate
    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "trace123",
        duration: 400,
        limit: 1,
        offset: 0,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.summary.totalSpans).toBe(4);
    expect(responseData.spans).toHaveLength(1);
    expect(responseData.summary.pageInfo.totalPages).toBe(2);
    expect(responseData.summary.pageInfo.currentPage).toBe(1);
    expect(responseData.summary.pageInfo.hasNextPage).toBe(true);
    expect(responseData.summary.pageInfo.hasPrevPage).toBe(false);

    // Should get the error span first (span2 - 600ms duration)
    expect(responseData.spans[0].spanId).toBe("span2");
    expect(responseData.spans[0].hasError).toBe(true);
  });

  it("should detect error spans with status.code === 'error'", async () => {
    const mockTraceDataWithErrorStatus = {
      spans: [
        {
          traceId: "traceError1",
          spanId: "span1",
          name: "HTTP GET /api/users",
          startTime: "2020-09-13T12:26:40.000Z",
          endTime: "2020-09-13T12:26:40.500Z",
          attributes: {
            "http.method": "GET",
            "http.url": "/api/users",
            "http.status_code": 500,
          },
          events: [],
          status: { code: "error", message: "Request failed" },
          resource: { service: "user-service" },
          scope: { name: "http-tracer" },
        },
        {
          traceId: "traceError1",
          spanId: "span2",
          name: "Successful operation",
          startTime: "2020-09-13T12:26:40.600Z",
          endTime: "2020-09-13T12:26:40.700Z",
          attributes: {},
          events: [],
          status: { code: "OK" },
          resource: { service: "other-service" },
          scope: { name: "other-tracer" },
        },
      ],
    };

    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/traceError1", () => {
        return HttpResponse.json(mockTraceDataWithErrorStatus);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "traceError1",
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.summary.hasErrors).toBe(true);
    expect(responseData.spans).toHaveLength(2);

    const errorSpan = responseData.spans.find((s: any) => s.spanId === "span1");
    const okSpan = responseData.spans.find((s: any) => s.spanId === "span2");

    expect(errorSpan.hasError).toBe(true);
    expect(okSpan.hasError).toBe(false);
  });

  it("should filter spans with status.code === 'error' when errorSpansOnly is true", async () => {
    const mockTraceDataWithErrorStatus = {
      spans: [
        {
          traceId: "traceError2",
          spanId: "span1",
          name: "HTTP GET /api/users",
          startTime: "2020-09-13T12:26:40.000Z",
          endTime: "2020-09-13T12:26:40.500Z",
          attributes: {
            "http.method": "GET",
            "http.url": "/api/users",
            "http.status_code": 500,
          },
          events: [],
          status: { code: "error", message: "Request failed" },
          resource: { service: "user-service" },
          scope: { name: "http-tracer" },
        },
        {
          traceId: "traceError2",
          spanId: "span2",
          name: "Successful operation",
          startTime: "2020-09-13T12:26:40.600Z",
          endTime: "2020-09-13T12:26:40.700Z",
          attributes: {},
          events: [],
          status: { code: "OK" },
          resource: { service: "other-service" },
          scope: { name: "other-tracer" },
        },
      ],
    };

    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/traceError2", () => {
        return HttpResponse.json(mockTraceDataWithErrorStatus);
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "traceError2",
        errorSpansOnly: true,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.summary.totalSpans).toBe(2);
    expect(responseData.spans).toHaveLength(1);
    expect(responseData.spans[0].spanId).toBe("span1");
    expect(responseData.spans[0].hasError).toBe(true);
  });

  it("should detect error spans with case-insensitive status.code", async () => {
    const mockTraceDataWithCaseInsensitiveError = {
      spans: [
        {
          traceId: "traceCaseInsensitive",
          spanId: "span1",
          name: "Service with ERROR status",
          startTime: "2020-09-13T12:26:40.000Z",
          endTime: "2020-09-13T12:26:40.500Z",
          attributes: {},
          events: [],
          status: { code: "ERROR", message: "Uppercase error" },
          resource: { service: "service1" },
          scope: { name: "tracer1" },
        },
        {
          traceId: "traceCaseInsensitive",
          spanId: "span2",
          name: "Service with Error status",
          startTime: "2020-09-13T12:26:40.600Z",
          endTime: "2020-09-13T12:26:40.700Z",
          attributes: {},
          events: [],
          status: { code: "Error", message: "Mixed case error" },
          resource: { service: "service2" },
          scope: { name: "tracer2" },
        },
        {
          traceId: "traceCaseInsensitive",
          spanId: "span3",
          name: "Successful operation",
          startTime: "2020-09-13T12:26:40.800Z",
          endTime: "2020-09-13T12:26:40.900Z",
          attributes: {},
          events: [],
          status: { code: "OK" },
          resource: { service: "service3" },
          scope: { name: "tracer3" },
        },
      ],
    };

    mswServer.use(
      http.get(
        MACKEREL_BASE_URL + "/api/v0/traces/traceCaseInsensitive",
        () => {
          return HttpResponse.json(mockTraceDataWithCaseInsensitiveError);
        },
      ),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "traceCaseInsensitive",
        errorSpansOnly: true,
      },
    });

    const responseData = JSON.parse(result.content[0].text as string);

    expect(responseData.summary.totalSpans).toBe(3);
    expect(responseData.spans).toHaveLength(2);

    const errorSpanIds = responseData.spans.map((s: any) => s.spanId);
    expect(errorSpanIds).toContain("span1");
    expect(errorSpanIds).toContain("span2");
    expect(errorSpanIds).not.toContain("span3");

    responseData.spans.forEach((span: any) => {
      expect(span.hasError).toBe(true);
    });
  });

  it("should handle 404 error", async () => {
    mswServer.use(
      http.get(MACKEREL_BASE_URL + "/api/v0/traces/nonexistent", () => {
        return HttpResponse.json({ error: "Trace not found" }, { status: 404 });
      }),
    );

    const server = setupServer(
      "get_trace",
      { inputSchema: TraceTool.GetTraceToolInput.shape },
      traceTool.getTrace,
    );
    const { client } = await setupClient(server);

    const result = await client.callTool({
      name: "get_trace",
      arguments: {
        traceId: "nonexistent",
      },
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Mackerel API error: 404");
  });
});
