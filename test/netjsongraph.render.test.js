import L from "leaflet";
import NetJSONGraphCore from "../src/js/netjsongraph.core";
import NetJSONGraphRender from "../src/js/netjsongraph.render";
import NetJSONGraphGUI from "../src/js/netjsongraph.gui";
import NetJSONGraphUtil from "../src/js/netjsongraph.util";
import {addPolygonOverlays} from "../src/js/netjsongraph.geojson";

// Import Worker functions and fixture for multiple interfaces tests
const {dealJSONData} = require("../src/js/netjsonWorker");
const multipleInterfacesFixture = require("../public/assets/data/netjson-multipleInterfaces.json");

const createUpdateLabelVisibilityMock = () =>
  jest.fn((self, show) =>
    new NetJSONGraphUtil().updateLabelVisibility(self, show),
  );

const JSONFILE = "test";
const JSONData = {
  date: "2019-04-03T05:06:54.000Z",
  nodes: [],
  links: [],
};
const param = "data1.json";
const nextParam = "data2.json";
const nextParam2 = "data3.json";
const data1 = {
  results: {
    nodes: [{id: "1"}, {id: "2"}],
    links: [],
  },
  next: "data2.json",
  prev: null,
};
const data2 = {
  results: {
    nodes: [{id: "3"}, {id: "4"}],
    links: [],
  },
  next: nextParam2,
};
const data3 = {
  results: {
    nodes: [{id: "5"}, {id: "6"}],
    links: [],
  },
  next: null,
};

const graph = new NetJSONGraphCore([JSONFILE, JSONFILE]);
graph.event = graph.utils.createEvent();
graph.setConfig({
  render: () => {},
  onInit() {
    return this.config;
  },
  onRender() {
    return this.config;
  },
  onUpdate() {
    return this.config;
  },
  afterUpdate() {
    return this.config;
  },
  onLoad() {
    return this.config;
  },
});
graph.setUtils();

window.fetch = jest.fn((url) => {
  if (url === JSONFILE) {
    return Promise.resolve(JSONData);
  }
  if (url.includes("bbox")) {
    return Promise.resolve({
      json: () =>
        Promise.resolve({
          nodes: [{id: "1"}, {id: "2"}],
          links: [],
        }),
    });
  }
  if (url === param) {
    return Promise.resolve({
      json: () => Promise.resolve(data1),
    });
  }
  if (url === nextParam) {
    return Promise.resolve({
      json: () => Promise.resolve(data2),
    });
  }
  if (url === nextParam2) {
    return Promise.resolve({
      json: () => Promise.resolve(data3),
    });
  }
  return Promise.reject(new Error("Fetch json file wrong!"));
});

describe("Test netjsongraph render", () => {
  beforeAll(() => {
    graph.setConfig({
      dealDataByWorker: "./error.js",
    });
  });

  afterAll(() => {
    graph.setConfig({
      dealDataByWorker: "",
    });
  });

  test("netjsongraph.js render function", () => {
    graph.render();

    // re render
    graph.utils.render();
  });
});

describe("highlight click handling", () => {
  test("uses Ctrl and Meta clicks to append and toggle selection", () => {
    const render = new NetJSONGraphRender();
    const echarts = {
      setOption: jest.fn(),
      on: jest.fn(),
      off: jest.fn(),
    };
    const highlightNode = jest.fn();
    const highlightLink = jest.fn();
    const previousClickHandler = jest.fn();
    const mockSelf = {
      config: {
        echartsOption: {},
        onClickElement: jest.fn(),
        mapOptions: {},
      },
      echarts,
      utils: {
        addActionToUrl: jest.fn(),
        clearHighlight: jest.fn(),
        deepMergeObj: jest.fn((base, custom) => ({...base, ...custom})),
        highlightLink,
        highlightNode,
      },
      echartsClickHandler: previousClickHandler,
    };
    render.echartsSetOption({}, mockSelf);
    const node = {id: "node-1"};
    mockSelf.echartsClickHandler({
      componentSubType: "graph",
      data: node,
      dataType: "node",
      event: {event: {ctrlKey: true}},
      seriesIndex: 0,
      dataIndex: 1,
    });
    const link = {source: "node-1", target: "node-2"};
    mockSelf.echartsClickHandler({
      componentSubType: "graph",
      data: link,
      dataType: "edge",
      event: {event: {}},
      seriesIndex: 0,
      dataIndex: 2,
    });
    mockSelf.echartsClickHandler({
      componentSubType: "lines",
      data: {link},
      event: {event: {}},
      seriesIndex: 1,
      dataIndex: 3,
    });
    mockSelf.echartsClickHandler({
      componentSubType: "scatter",
      data: {node},
      event: {event: {}},
      seriesIndex: 2,
      dataIndex: 4,
    });
    mockSelf.echartsClickHandler({
      componentSubType: "graph",
      data: node,
      dataType: "node",
      event: {event: {metaKey: true}},
      seriesIndex: 0,
      dataIndex: 1,
    });
    expect(highlightNode).toHaveBeenNthCalledWith(1, node, {
      showInfo: true,
      append: true,
      toggle: true,
      seriesIndex: 0,
      dataIndex: 1,
      dataType: "node",
    });
    expect(highlightNode).toHaveBeenNthCalledWith(2, node, {
      showInfo: true,
      append: false,
      toggle: false,
      seriesIndex: 2,
      dataIndex: 4,
    });
    expect(highlightNode).toHaveBeenNthCalledWith(3, node, {
      showInfo: true,
      append: true,
      toggle: true,
      seriesIndex: 0,
      dataIndex: 1,
      dataType: "node",
    });
    expect(highlightLink).toHaveBeenNthCalledWith(1, link, {
      showInfo: true,
      append: false,
      toggle: false,
      seriesIndex: 0,
      dataIndex: 2,
      dataType: "edge",
    });
    expect(highlightLink).toHaveBeenNthCalledWith(2, link, {
      showInfo: true,
      append: false,
      toggle: false,
      seriesIndex: 1,
      dataIndex: 3,
    });
    expect(echarts.off).toHaveBeenCalledWith("click", previousClickHandler);
    expect(echarts.on).toHaveBeenCalledWith(
      "click",
      mockSelf.echartsClickHandler,
    );
  });

  test("derives border opacity from hex and RGB fill colors", () => {
    const render = new NetJSONGraphRender();
    expect(render.getColorWithOpacity("#abc", 0.25)).toBe(
      "rgba(170, 187, 204, 0.25)",
    );
    expect(render.getColorWithOpacity("rgb(21, 102, 169)", 0.5)).toBe(
      "rgba(21, 102, 169, 0.5)",
    );
    expect(render.getColorWithOpacity("red", 0.5)).toBe("red");
    expect(render.getColorWithOpacity(null, 0.5)).toBeNull();
  });

  test("replacing point popups preserves modifier selection and cancels stale clicks", () => {
    jest.useFakeTimers();
    try {
      const render = new NetJSONGraphRender();
      const previousPopup = {remove: jest.fn()};
      const self = {
        config: {
          echartsOption: {},
          mapOptions: {nodePopup: {show: true}},
          onClickElement: jest.fn(),
        },
        echarts: {setOption: jest.fn(), on: jest.fn()},
        leaflet: {currentPopup: previousPopup, currentPopupRequest: {}},
        gui: {loadNodePopup: jest.fn()},
        utils: {
          deepMergeObj: jest.fn((base, custom) => ({...base, ...custom})),
          addActionToUrl: jest.fn(),
          clearHighlight: jest.fn(),
          highlightNode: jest.fn(),
          setTooltipVisibility: jest.fn(),
          updateLabelVisibility: jest.fn(),
        },
      };
      previousPopup.remove.mockImplementation(() => {
        if (self.leaflet.currentPopup === previousPopup) {
          self.utils.clearHighlight();
        }
      });
      render.echartsSetOption({}, self);
      self.utils.clearHighlight.mockClear();
      const first = {id: "first"};
      const second = {id: "second"};
      self.echartsClickHandler({
        componentSubType: "scatter",
        data: {node: first},
        event: {event: {ctrlKey: true}},
      });
      expect(previousPopup.remove).toHaveBeenCalledTimes(1);
      expect(self.leaflet.currentPopupRequest).toBeNull();
      expect(self.utils.clearHighlight).not.toHaveBeenCalled();
      expect(self.utils.highlightNode).toHaveBeenLastCalledWith(
        first,
        expect.objectContaining({append: true, toggle: true}),
      );
      expect(self.utils.setTooltipVisibility).toHaveBeenCalledWith(self, true);
      expect(self.utils.updateLabelVisibility).toHaveBeenCalledWith(self, true);
      self.echartsClickHandler({
        componentSubType: "scatter",
        data: {node: second},
      });
      expect(self.gui.loadNodePopup).not.toHaveBeenCalled();
      jest.runAllTimers();
      expect(self.gui.loadNodePopup).toHaveBeenCalledTimes(1);
      expect(self.gui.loadNodePopup).toHaveBeenCalledWith(second);
    } finally {
      jest.useRealTimers();
    }
  });

  test("formats graph and map tooltips and positions links inside the view", () => {
    const render = new NetJSONGraphRender();
    const self = {
      config: {echartsOption: {}, mapOptions: {}},
      echarts: {setOption: jest.fn(), on: jest.fn()},
      utils: {
        deepMergeObj: jest.fn((base, custom) => ({...base, ...custom})),
        getNodeTooltipInfo: jest.fn(() => "node tooltip"),
        getLinkTooltipInfo: jest.fn(() => "link tooltip"),
      },
    };
    render.echartsSetOption({}, self);
    const {tooltip} = self.echarts.setOption.mock.calls[0][0];
    const node = {id: "node-1"};
    const link = {source: "node-1", target: "node-2"};
    expect(
      tooltip.formatter({
        componentSubType: "graph",
        dataType: "node",
        data: node,
      }),
    ).toBe("node tooltip");
    expect(
      tooltip.formatter({
        componentSubType: "graph",
        dataType: "edge",
        data: link,
      }),
    ).toBe("link tooltip");
    expect(tooltip.formatter({componentSubType: "scatter", data: {node}})).toBe(
      "node tooltip",
    );
    expect(tooltip.formatter({componentSubType: "lines", data: {link}})).toBe(
      "link tooltip",
    );
    const size = {viewSize: [200, 100], contentSize: [80, 40]};
    expect(
      tooltip.position(
        [100, 50],
        {componentSubType: "scatter"},
        null,
        null,
        size,
      ),
    ).toBe("right");
    expect(
      tooltip.position(
        [180, 50],
        {componentSubType: "scatter"},
        null,
        null,
        size,
      ),
    ).toBe("left");
    expect(
      tooltip.position(
        [180, 50],
        {componentSubType: "lines"},
        null,
        null,
        size,
      ),
    ).toEqual([90, 30]);
  });
});

describe("Test netjsongraph setConfig", () => {
  test("NetJSONGraphCore support dynamic modification of config parameters", () => {
    graph.setConfig({
      nodeSize: 1,
    });
    expect(graph.config.nodeSize).toBe(1);
    graph.setConfig({
      nodeSize: 5,
    });
    expect(graph.config.nodeSize).toBe(5);
  });
  test("Modify el config", () => {
    const obj1 = new NetJSONGraphCore([JSONFILE, JSONFILE]);
    expect(obj1.config.el).toBeUndefined();
    obj1.setConfig({});
    expect(obj1.el).toBe(document.body);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const obj2 = new NetJSONGraphCore([JSONFILE, JSONFILE]);
    obj2.setConfig({
      el: container,
    });
    expect(obj2.config.el).toBe(container);
    obj2.setConfig({});
    expect(obj2.el).toBe(container);

    const obj3 = new NetJSONGraphCore([JSONFILE, JSONFILE]);
    obj3.setConfig();
    expect(obj3.el).toBe(document.body);

    container.setAttribute("id", "container");
    const obj4 = new NetJSONGraphCore([JSONFILE, JSONFILE]);
    obj4.setConfig({
      el: "#container",
    });
    expect(obj4.el).toBe(container);
    document.body.removeChild(container);

    obj1.setConfig({
      el: "#container",
    });
    expect(obj1.el).toBe(document.body);
  });
});

describe("Test netjsongraph JSONDataUpdate", () => {
  beforeAll(() => {
    graph.setConfig({
      metadata: true,
      dealDataByWorker: "./error.js",
    });
  });

  afterAll(() => {
    graph.setConfig({
      metadata: true,
      dealDataByWorker: "",
    });
  });

  test("Callback function executed when data update. Update Information and view.", () => {
    graph.utils.JSONDataUpdate.call(graph, {
      metadata: {},
      date: "2019-04-03T09:06:54.000Z",
      nodes: [{id: "1"}],
      links: [{id: "2"}],
    });
  });
  test("Update metadata test.", () => {
    graph.utils.JSONDataUpdate.call(
      graph,
      {
        metadata: {},
        nodes: [],
        links: [],
      },
      true,
      false,
    );
  });
  test("Update metadata false test.", () => {
    graph.setConfig({
      metadata: false,
    });
    graph.render();
    graph.utils.JSONDataUpdate.call(
      graph,
      {
        metadata: {},
        nodes: [],
        links: [],
      },
      true,
      false,
    );
  });
  test("Deal with webWorker.", () => {
    graph.utils.JSONDataUpdate.call(graph, {
      nodes: [],
      links: [],
    });
  });
  test("Merge data -- map append.", () => {
    graph.setConfig({
      dealDataByWorker: "",
    });
    graph.utils.JSONDataUpdate.call(
      graph,
      {
        nodes: [],
        links: [],
      },
      false,
    );
  });
  test("Merge data -- graph add.", () => {
    graph.setConfig({
      // _this.utils.mapRender === undefined
      render: undefined,
    });
    graph.utils.JSONDataUpdate.call(
      graph,
      {
        nodes: [],
        links: [],
      },
      false,
    );
  });
  test("JSON update event emit.", () => {
    graph.event.emit("renderArray");
  });
});

describe("Test deal data by worker", () => {
  const eventData = {
    data: JSONData,
  };

  window.Worker = jest.fn((url) => {
    if (url === "worker.js") {
      return {
        postMessage: jest.fn(),
        onmessage: jest.fn(),
        addEventListener: jest.fn((event, callback) => {
          if (event === "message") {
            callback(eventData);
          }
        }),
      };
    }
    if (url === "multipleInterfacesWorker.js") {
      // Mock Worker that invokes actual dealJSONData on received data
      return {
        postMessage: jest.fn(function (data) {
          // Store reference for callback
          this.receivedData = data;
        }),
        onmessage: jest.fn(),
        addEventListener: jest.fn(function (event, callback) {
          if (event === "message") {
            // Invoke actual dealJSONData on the posted data
            const processed = dealJSONData(this.receivedData);
            callback({data: processed});
          }
        }),
      };
    }
    return null;
  });

  beforeAll(() => {
    graph.setConfig({
      dealDataByWorker: "worker.js",
    });
    graph.render();
  });

  test("Should set the data property using worker", () => {
    expect(graph.data).toEqual(eventData.data);
  });

  test("Test A: Actual Worker processing with real fixture", () => {
    // Deep copy the fixture to avoid mutations
    const fixtureData = JSON.parse(JSON.stringify(multipleInterfacesFixture));

    // Process through actual dealJSONData function
    const processed = dealJSONData(fixtureData);

    // Assert all 6 nodes remain
    expect(processed.nodes.length).toBe(6);

    // Assert exactly 2 links remain after dedup and self-loop removal
    expect(processed.links.length).toBe(2);

    // Build set of link keys for verification
    const linkKeys = new Set(
      processed.links.map((link) => `${link.source}~${link.target}`),
    );

    // Assert the exact canonical link pairs after deduplication and self-loop removal
    expect(linkKeys.has("172.31.2.100~172.31.0.5")).toBe(true);
    expect(linkKeys.has("172.31.0.5~172.31.1.100")).toBe(true);

    // Verify no self-loops
    processed.links.forEach((link) => {
      expect(link.source).not.toBe(link.target);
    });
  });

  // Helper to create a mock Worker that processes interface-addressed data
  function createMultipleInterfacesMockWorker(onMessageProcessed) {
    return {
      postMessage: jest.fn(function (data) {
        this.receivedData = JSON.parse(JSON.stringify(data));
      }),
      onmessage: jest.fn(),
      addEventListener: jest.fn(function (event, callback) {
        if (event === "message") {
          const processed = dealJSONData(this.receivedData);
          callback({data: processed});
          if (onMessageProcessed) {
            onMessageProcessed();
          }
        }
      }),
    };
  }

  test("Test B: Real core render() flow with Worker and multiple interfaces fixture", async () => {
    const graphMI = new NetJSONGraphCore("multipleInterfacesUrl");
    graphMI.event = graphMI.utils.createEvent();

    const originalWorker = window.Worker;
    const originalFetch = window.fetch;

    window.Worker = jest.fn((url) => {
      if (url === "multipleInterfacesWorker.js") {
        return createMultipleInterfacesMockWorker();
      }
      return originalWorker(url);
    });

    window.fetch = jest.fn((url) => {
      if (url === "multipleInterfacesUrl") {
        return Promise.resolve(multipleInterfacesFixture);
      }
      return originalFetch(url);
    });

    graphMI.setConfig({
      dealDataByWorker: "multipleInterfacesWorker.js",
      render: () => {},
      prepareData: () => {},
      afterUpdate: () => {},
      onRender: () => {},
      onReady: () => {},
      onLoad: () => {},
      onInit: () => {},
      onUpdate: () => {},
    });
    graphMI.setUtils();

    graphMI.render();

    // Wait for async render/Worker processing to complete
    return new Promise((resolve, reject) => {
      const maxWait = 5000;
      const startTime = Date.now();

      const checkState = () => {
        // Check if Worker was called and graph state reflects processing
        if (
          graphMI.data &&
          graphMI.data.links &&
          graphMI.nodeLinkIndex &&
          graphMI.nodeLinkIndex["172.31.2.100~172.31.0.5"]
        ) {
          try {
            expect(
              graphMI.nodeLinkIndex["172.31.2.100~172.31.0.5"],
            ).toBeDefined();
            expect(
              graphMI.nodeLinkIndex["172.31.0.5~172.31.1.100"],
            ).toBeDefined();
            expect(graphMI.data.links.length).toBe(2);
            resolve();
          } catch (error) {
            reject(error);
          } finally {
            window.Worker = originalWorker;
            window.fetch = originalFetch;
          }
        } else if (Date.now() - startTime > maxWait) {
          window.Worker = originalWorker;
          window.fetch = originalFetch;
          reject(
            new Error(
              "Test B: Graph state not updated after Worker processing within 5 seconds",
            ),
          );
        } else {
          setTimeout(checkState, 50);
        }
      };
      checkState();
    });
  }, 15000);

  test("Test D: Callback semantics with Worker and cloned data", () => {
    const graphCB = new NetJSONGraphCore("test");
    graphCB.event = graphCB.utils.createEvent();

    let callbackInvoked = false;
    let callbackObservedIndex = null;

    const testCallback = jest.fn(() => {
      callbackInvoked = true;
      // Capture nodeLinkIndex state when callback executes
      callbackObservedIndex = JSON.parse(JSON.stringify(graphCB.nodeLinkIndex));
    });

    const originalWorker = window.Worker;

    try {
      window.Worker = jest.fn((url) => {
        if (url === "multipleInterfacesWorker.js") {
          return createMultipleInterfacesMockWorker();
        }
        return originalWorker(url);
      });

      graphCB.setConfig({
        dealDataByWorker: "multipleInterfacesWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      graphCB.setUtils();

      // Set up initial state with fixture data
      const fixtureData = JSON.parse(JSON.stringify(multipleInterfacesFixture));
      graphCB.nodeLinkIndex = {};
      fixtureData.nodes.forEach((node) => {
        graphCB.nodeLinkIndex[node.id] = node;
      });
      graphCB.data = fixtureData;

      // Call dealDataByWorker with callback
      graphCB.utils.dealDataByWorker.call(
        graphCB,
        fixtureData,
        "multipleInterfacesWorker.js",
        testCallback,
      );

      // Verify callback was invoked
      expect(testCallback).toHaveBeenCalled();
      expect(callbackInvoked).toBe(true);

      // Verify the callback received the Worker-transformed processedData
      // (the first call argument), not the original input
      const processedArg = testCallback.mock.calls[0][0];
      expect(processedArg).toBeDefined();
      expect(processedArg).not.toBe(fixtureData);
      const processedNodeIds = new Set(
        processedArg.nodes.map((node) => node.id),
      );
      // The Worker rewrote every link endpoint to a canonical node ID;
      // the original input addressed links by interface
      processedArg.links.forEach((link) => {
        expect(processedNodeIds.has(link.source)).toBe(true);
        expect(processedNodeIds.has(link.target)).toBe(true);
      });

      // Verify callback observed canonical link keys in nodeLinkIndex
      expect(callbackObservedIndex["172.31.2.100~172.31.0.5"]).toBeDefined();
      expect(callbackObservedIndex["172.31.0.5~172.31.1.100"]).toBeDefined();

      // Verify callback observed correct number of canonical links
      const canonicalLinkCount = Object.keys(callbackObservedIndex).filter(
        (key) => key.includes("~"),
      ).length;
      expect(canonicalLinkCount).toBe(2);

      // Verify input was NOT mutated: original fixture still has 4 links
      // This confirms Worker received a structured clone, not a reference
      expect(fixtureData.links.length).toBe(4);
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test E: Appending data preserves existing nodeLinkIndex entries", () => {
    // Test appending (override = false) with Worker
    const graphAppend = new NetJSONGraphCore("test");
    graphAppend.event = graphAppend.utils.createEvent();

    const originalWorker = window.Worker;

    try {
      window.Worker = jest.fn((url) => {
        if (url === "multipleInterfacesWorker.js") {
          return createMultipleInterfacesMockWorker();
        }
        return originalWorker(url);
      });

      graphAppend.setConfig({
        dealDataByWorker: "multipleInterfacesWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      graphAppend.setUtils();

      // Set up initial state with some existing nodes and links
      const existingData = {
        nodes: [{id: "existing1"}, {id: "existing2"}],
        links: [{source: "existing1", target: "existing2"}],
      };
      graphAppend.data = existingData;
      graphAppend.nodeLinkIndex = {};
      existingData.nodes.forEach((node) => {
        graphAppend.nodeLinkIndex[node.id] = node;
      });
      const [existingLink] = existingData.links;
      graphAppend.nodeLinkIndex["existing1~existing2"] = existingLink;

      // Prepare appended fixture (interface-addressed data)
      const appendData = JSON.parse(JSON.stringify(multipleInterfacesFixture));

      // Call dealDataByWorker with callback and override = false
      let callbackInvoked = false;
      const testCallback = jest.fn(() => {
        callbackInvoked = true;
      });

      graphAppend.utils.dealDataByWorker.call(
        graphAppend,
        appendData,
        "multipleInterfacesWorker.js",
        testCallback,
        false, // override = false (append mode)
      );

      // Verify callback was invoked
      expect(testCallback).toHaveBeenCalled();
      expect(callbackInvoked).toBe(true);

      // Verify existing nodeLinkIndex entries are preserved
      expect(graphAppend.nodeLinkIndex.existing1).toBeDefined();
      expect(graphAppend.nodeLinkIndex.existing2).toBeDefined();
      expect(graphAppend.nodeLinkIndex["existing1~existing2"]).toBeDefined();

      // Verify canonical links from Worker are added
      expect(
        graphAppend.nodeLinkIndex["172.31.2.100~172.31.0.5"],
      ).toBeDefined();
      expect(
        graphAppend.nodeLinkIndex["172.31.0.5~172.31.1.100"],
      ).toBeDefined();
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test F: Appending data retains links between existing and new nodes", () => {
    // Test that links connecting existing nodes to newly appended nodes are retained
    const graphCrossLink = new NetJSONGraphCore("test");
    graphCrossLink.event = graphCrossLink.utils.createEvent();

    const originalWorker = window.Worker;

    try {
      window.Worker = jest.fn((url) => {
        if (url === "customWorker.js") {
          return {
            postMessage: jest.fn(function (data) {
              this.receivedData = JSON.parse(JSON.stringify(data));
            }),
            onmessage: jest.fn(),
            addEventListener: jest.fn(function (event, callback) {
              if (event === "message") {
                // Simulate Worker processing: convert interface addresses to canonical IDs
                const processed = {
                  nodes: this.receivedData.nodes.map((node) => ({
                    ...node,
                    id: node.id === "172.31.0.1" ? "node-new-1" : node.id,
                  })),
                  links: this.receivedData.links.map((link) => ({
                    ...link,
                    source:
                      link.source === "172.31.0.1" ? "node-new-1" : link.source,
                  })),
                };
                callback({data: processed});
              }
            }),
          };
        }
        return originalWorker(url);
      });

      graphCrossLink.setConfig({
        dealDataByWorker: "customWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      graphCrossLink.setUtils();

      // Set up existing state: one node with an ID
      graphCrossLink.data = {
        nodes: [{id: "existing-node", local_addresses: ["existing-if"]}],
        links: [],
      };
      graphCrossLink.nodeLinkIndex = {
        "existing-node": {id: "existing-node"},
      };

      // Prepare appended data: new node with a link to existing node
      const appendData = {
        nodes: [{id: "172.31.0.1"}],
        links: [{source: "172.31.0.1", target: "existing-if"}],
      };

      let callbackInvoked = false;
      const testCallback = jest.fn(() => {
        callbackInvoked = true;
      });

      graphCrossLink.utils.dealDataByWorker.call(
        graphCrossLink,
        appendData,
        "customWorker.js",
        testCallback,
        false, // override = false (append mode)
      );

      expect(testCallback).toHaveBeenCalled();
      expect(callbackInvoked).toBe(true);

      // Verify the cross-link between existing and new nodes is retained
      // Note: the mock worker converts 172.31.0.1 to node-new-1
      expect(
        graphCrossLink.nodeLinkIndex["node-new-1~existing-node"],
      ).toBeDefined();
      expect(graphCrossLink.nodeLinkIndex["existing-node"]).toBeDefined();
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test F2: Appending data deduplicates links after interface canonicalization", () => {
    const appendGraph = new NetJSONGraphCore("test");
    appendGraph.event = appendGraph.utils.createEvent();

    const originalWorker = window.Worker;

    try {
      window.Worker = jest.fn(() => ({
        postMessage: jest.fn(),
        addEventListener: jest.fn((event, callback) => {
          if (event === "message") {
            callback({
              data: {
                nodes: [{id: "new-node"}],
                links: [
                  {source: "new-node", target: "existing-if"},
                  {source: "new-node", target: "existing-node"},
                ],
              },
            });
          }
        }),
      }));

      appendGraph.setConfig({
        dealDataByWorker: "customWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      appendGraph.setUtils();

      const existingNode = {
        id: "existing-node",
        local_addresses: ["existing-if"],
      };
      appendGraph.data = {nodes: [existingNode], links: []};
      appendGraph.nodeLinkIndex = {"existing-node": existingNode};

      const callback = jest.fn();

      appendGraph.utils.dealDataByWorker.call(
        appendGraph,
        {
          nodes: [{id: "new-node"}],
          links: [
            {source: "new-node", target: "existing-if"},
            {source: "new-node", target: "existing-node"},
          ],
        },
        "customWorker.js",
        callback,
        false,
      );

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls[0][0].links).toHaveLength(1);
      expect(callback.mock.calls[0][0].links[0]).toMatchObject({
        source: "new-node",
        target: "existing-node",
      });
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test F4: Direct node IDs take precedence over retained interface aliases", () => {
    const appendGraph = new NetJSONGraphCore("test");
    appendGraph.event = appendGraph.utils.createEvent();
    const originalWorker = window.Worker;

    try {
      window.Worker = jest.fn(() => ({
        postMessage: jest.fn(),
        addEventListener: jest.fn((event, callback) => {
          if (event === "message") {
            callback({
              data: {
                nodes: [{id: "B"}, {id: "C"}],
                links: [{source: "B", target: "C"}],
              },
            });
          }
        }),
      }));

      appendGraph.setConfig({
        dealDataByWorker: "customWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      appendGraph.setUtils();

      const existingNode = {id: "A", local_addresses: ["B"]};
      appendGraph.data = {nodes: [existingNode], links: []};
      appendGraph.nodeLinkIndex = {A: existingNode};

      const callback = jest.fn();

      appendGraph.utils.dealDataByWorker.call(
        appendGraph,
        {
          nodes: [{id: "B"}, {id: "C"}],
          links: [{source: "B", target: "C"}],
        },
        "customWorker.js",
        callback,
        false,
      );

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls[0][0].links).toEqual([
        {source: "B", target: "C"},
      ]);
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test F3: Appending data removes self-loops after interface canonicalization", () => {
    const appendGraph = new NetJSONGraphCore("test");
    appendGraph.event = appendGraph.utils.createEvent();
    const originalWorker = window.Worker;

    try {
      window.Worker = jest.fn(() => ({
        postMessage: jest.fn(),
        addEventListener: jest.fn((event, callback) => {
          if (event === "message") {
            callback({
              data: {
                nodes: [{id: "new-node"}],
                links: [{source: "existing-node", target: "existing-if"}],
              },
            });
          }
        }),
      }));

      appendGraph.setConfig({
        dealDataByWorker: "customWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      appendGraph.setUtils();

      const existingNode = {
        id: "existing-node",
        local_addresses: ["existing-if"],
      };
      appendGraph.data = {nodes: [existingNode], links: []};
      appendGraph.nodeLinkIndex = {"existing-node": existingNode};

      const callback = jest.fn();

      appendGraph.utils.dealDataByWorker.call(
        appendGraph,
        {
          nodes: [{id: "new-node"}],
          links: [{source: "existing-node", target: "existing-if"}],
        },
        "customWorker.js",
        callback,
        false,
      );

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls[0][0].links).toHaveLength(0);
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test G: Replacement (override = true) clears stale nodeLinkIndex entries", () => {
    // Verify that replacement mode still clears the index as before
    const graphReplace = new NetJSONGraphCore("test");
    graphReplace.event = graphReplace.utils.createEvent();

    const originalWorker = window.Worker;

    try {
      window.Worker = jest.fn((url) => {
        if (url === "multipleInterfacesWorker.js") {
          return createMultipleInterfacesMockWorker();
        }
        return originalWorker(url);
      });

      graphReplace.setConfig({
        dealDataByWorker: "multipleInterfacesWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      graphReplace.setUtils();

      // Set up initial state with some nodes
      graphReplace.data = {
        nodes: [{id: "old-node"}],
        links: [],
      };
      graphReplace.nodeLinkIndex = {
        "old-node": {id: "old-node"},
        "old-link": {source: "old-node", target: "other"},
      };

      const fixtureData = JSON.parse(JSON.stringify(multipleInterfacesFixture));

      let callbackInvoked = false;
      const testCallback = jest.fn(() => {
        callbackInvoked = true;
      });

      graphReplace.utils.dealDataByWorker.call(
        graphReplace,
        fixtureData,
        "multipleInterfacesWorker.js",
        testCallback,
        true, // override = true (replacement mode)
      );

      expect(testCallback).toHaveBeenCalled();
      expect(callbackInvoked).toBe(true);

      // Verify old entries are cleared
      expect(graphReplace.nodeLinkIndex["old-node"]).toBeUndefined();
      expect(graphReplace.nodeLinkIndex["old-link"]).toBeUndefined();

      // Verify new canonical entries are present
      expect(
        graphReplace.nodeLinkIndex["172.31.2.100~172.31.0.5"],
      ).toBeDefined();
      expect(
        graphReplace.nodeLinkIndex["172.31.0.5~172.31.1.100"],
      ).toBeDefined();
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test J: Append rebuilds flatNodes cache from merged nodes, not chunk-only cache", () => {
    // Regression test: when appendData() merges chunk-only incoming data,
    // the Worker's flatNodes cache contains only new nodes. The rebuild ensures
    // flatNodes includes all nodes (old and new) with properties, so link
    // endpoint resolution works for both old and new links.
    const graphMap = new NetJSONGraphCore("test");
    graphMap.event = graphMap.utils.createEvent();

    // Manually wire render utilities for map mode
    const renderMethods = {};
    Object.getOwnPropertyNames(NetJSONGraphRender.prototype).forEach((name) => {
      if (name !== "constructor") {
        renderMethods[name] = NetJSONGraphRender.prototype[name];
      }
    });
    graphMap.utils = Object.assign(
      Object.create(graphMap.utils),
      renderMethods,
    );
    graphMap.setUtils();
    graphMap.event = graphMap.utils.createEvent();

    graphMap.setConfig({
      render: graphMap.utils.mapRender, // Set render to mapRender
      afterUpdate: () => {},
      onRender: () => {},
      onReady: () => {},
      onLoad: () => {},
      onInit: () => {},
      onUpdate: () => {},
    });

    // Stub echarts and leaflet since we're testing data flow, not rendering
    graphMap.echarts = {
      setOption: jest.fn(),
      appendData: jest.fn(),
      getModel: () => ({
        getSeriesByIndex: () => ({
          getData: () => ({count: () => 0}),
        }),
      }),
    };
    graphMap.leaflet = {};

    // Start with nodes A and B with geographic properties
    const nodeA = {
      id: "A",
      label: "Node A",
      properties: {location: {lat: 10, lng: 20}},
    };
    const nodeB = {
      id: "B",
      label: "Node B",
      properties: {location: {lat: 11, lng: 21}},
    };
    const linkAB = {source: "A", target: "B"};

    graphMap.data = {
      nodes: [nodeA, nodeB],
      links: [linkAB],
      flatNodes: {A: nodeA, B: nodeB}, // Existing complete flatNodes
    };

    // Simulate a Worker append with only the new nodes' flatNodes cache
    // (like a chunk-only Worker response)
    const nodeC = {
      id: "C",
      label: "Node C",
      properties: {location: {lat: 12, lng: 22}},
    };
    const nodeD = {
      id: "D",
      label: "Node D",
      properties: {location: {lat: 13, lng: 23}},
    };
    const linkCD = {source: "C", target: "D"};
    const linkBC = {source: "B", target: "C"};

    const appendData = {
      nodes: [nodeC, nodeD],
      links: [linkCD, linkBC],
      flatNodes: {C: nodeC, D: nodeD}, // Chunk-only cache from Worker
    };

    // Call appendData directly (the fix rebuilds flatNodes from merged nodes)
    graphMap.utils.appendData(appendData, graphMap);

    // Verify the final flatNodes includes all four nodes
    expect(graphMap.data.flatNodes).toBeDefined();
    expect(graphMap.data.flatNodes.A).toBeDefined();
    expect(graphMap.data.flatNodes.B).toBeDefined();
    expect(graphMap.data.flatNodes.C).toBeDefined();
    expect(graphMap.data.flatNodes.D).toBeDefined();

    // Verify flatNodes entries have the same ID and properties as the merged nodes
    // (fastDeepCopy creates new objects, so check by value not reference)
    expect(graphMap.data.flatNodes.A.id).toBe("A");
    expect(graphMap.data.flatNodes.A.label).toBe("Node A");
    expect(graphMap.data.flatNodes.B.id).toBe("B");
    expect(graphMap.data.flatNodes.C.id).toBe("C");
    expect(graphMap.data.flatNodes.D.id).toBe("D");

    // Verify all links can resolve their endpoints
    graphMap.data.links.forEach((link) => {
      expect(graphMap.data.flatNodes[link.source]).toBeDefined();
      expect(graphMap.data.flatNodes[link.target]).toBeDefined();
    });
  });

  test("Test K: Append seeds renderFlatNodes from self.data.nodes when flatNodes caches are absent", () => {
    const graphMap = new NetJSONGraphCore("test");
    graphMap.event = graphMap.utils.createEvent();

    const renderMethods = {};
    Object.getOwnPropertyNames(NetJSONGraphRender.prototype).forEach((name) => {
      if (name !== "constructor") {
        renderMethods[name] = NetJSONGraphRender.prototype[name];
      }
    });
    graphMap.utils = Object.assign(
      Object.create(graphMap.utils),
      renderMethods,
    );
    graphMap.setUtils();

    graphMap.setConfig({
      render: graphMap.utils.mapRender,
      afterUpdate: () => {},
      onRender: () => {},
      onReady: () => {},
      onLoad: () => {},
      onInit: () => {},
      onUpdate: () => {},
    });

    graphMap.echarts = {
      setOption: jest.fn(),
      appendData: jest.fn(),
      getModel: () => ({
        getSeriesByIndex: () => ({
          getData: () => ({count: () => 0}),
        }),
      }),
    };
    graphMap.leaflet = {};

    const nodeA = {
      id: "A",
      label: "Node A",
      properties: {location: {lat: 10, lng: 20}},
    };
    const nodeB = {
      id: "B",
      label: "Node B",
      properties: {location: {lat: 11, lng: 21}},
    };

    graphMap.data = {
      nodes: [nodeA],
      links: [],
    };

    const appendData = {
      nodes: [nodeB],
      links: [{source: "A", target: "B"}],
    };

    graphMap.utils.appendData(appendData, graphMap);

    expect(graphMap.data.flatNodes).toBeDefined();
    expect(graphMap.data.flatNodes.A).toBeDefined();
    expect(graphMap.data.flatNodes.B).toBeDefined();
    expect(graphMap.data.flatNodes.A.id).toBe("A");
    expect(graphMap.data.flatNodes.B.id).toBe("B");
  });
  test("Test H: JSONDataUpdate append mode applies Worker-transformed data, not original input", async () => {
    // Integration test through JSONDataUpdate(override = false): the graph must
    // end up containing the Worker response, never the original input.
    const graphAppend = new NetJSONGraphCore("test");
    // Build a utils object that has the render methods (addData/mergeData, etc.)
    // layered over the update/util methods, WITHOUT mutating the shared
    // NetJSONGraphRender.prototype (which other tests instantiate directly).
    const renderMethods = {};
    Object.getOwnPropertyNames(NetJSONGraphRender.prototype).forEach((name) => {
      if (name !== "constructor") {
        renderMethods[name] = NetJSONGraphRender.prototype[name];
      }
    });
    graphAppend.utils = Object.assign(
      Object.create(graphAppend.utils),
      renderMethods,
    );
    graphAppend.setUtils();
    graphAppend.event = graphAppend.utils.createEvent();

    const originalWorker = window.Worker;
    const afterUpdateCallback = jest.fn();

    try {
      // Set up initial state
      graphAppend.data = {
        nodes: [{id: "existing-node", label: "existing"}],
        links: [],
      };
      graphAppend.nodeLinkIndex = {
        "existing-node": graphAppend.data.nodes[0],
      };

      graphAppend.setConfig({
        dealDataByWorker: "transformWorker.js",
        render: () => {},
        prepareData: () => {},
        metadata: false,
        afterUpdate: afterUpdateCallback,
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      graphAppend.setUtils();

      // Mock Worker that returns a cloned response with a transformed node ID
      window.Worker = jest.fn((url) => {
        if (url === "transformWorker.js") {
          return {
            postMessage: jest.fn(function storeData(data) {
              this.receivedData = JSON.parse(JSON.stringify(data));
            }),
            onmessage: jest.fn(),
            addEventListener: jest.fn(
              function emitTransformed(event, callback) {
                if (event === "message") {
                  // Clone and transform incoming node ID: incoming-original -> incoming-canonical
                  const processed = JSON.parse(
                    JSON.stringify(this.receivedData),
                  );
                  processed.nodes = processed.nodes.map((node) => ({
                    ...node,
                    id:
                      node.id === "incoming-original"
                        ? "incoming-canonical"
                        : node.id,
                  }));
                  processed.links = processed.links.map((link) => ({
                    ...link,
                    source:
                      link.source === "incoming-original"
                        ? "incoming-canonical"
                        : link.source,
                    target:
                      link.target === "incoming-original"
                        ? "incoming-canonical"
                        : link.target,
                  }));
                  callback({data: processed});
                }
              },
            ),
          };
        }
        return originalWorker(url);
      });

      // Original input: node addressed as "incoming-original"
      const appendData = {
        nodes: [{id: "incoming-original", label: "incoming"}],
        links: [{source: "incoming-original", target: "existing-node"}],
      };

      // Append through the JSONDataUpdate path (override = false)
      await graphAppend.utils.JSONDataUpdate.call(
        graphAppend,
        appendData,
        false,
      );

      const graphNodes = graphAppend.data.nodes;
      const existingInGraph = graphNodes.find((n) => n.id === "existing-node");
      const canonicalInGraph = graphNodes.find(
        (n) => n.id === "incoming-canonical",
      );
      const originalInGraph = graphNodes.find(
        (n) => n.id === "incoming-original",
      );

      // The existing node remains
      expect(existingInGraph).toBeDefined();

      // The Worker-transformed node is present in the graph
      expect(canonicalInGraph).toBeDefined();

      // The original (pre-Worker) ID is absent. This assertion fails if the
      // original input were applied instead of the Worker response.
      expect(originalInGraph).toBeUndefined();

      // nodeLinkIndex references the exact graph objects
      expect(graphAppend.nodeLinkIndex["incoming-canonical"]).toBe(
        canonicalInGraph,
      );
      expect(graphAppend.nodeLinkIndex["existing-node"]).toBe(existingInGraph);

      // afterUpdate was called
      expect(afterUpdateCallback).toHaveBeenCalled();
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test I: Appending duplicate node ID preserves existing node in nodeLinkIndex", () => {
    // Regression test: verify that appending data with duplicate node ID does not
    // replace the existing node in nodeLinkIndex (consistency with mergeData behavior)
    const graphDupNode = new NetJSONGraphCore("test");
    graphDupNode.event = graphDupNode.utils.createEvent();

    const originalWorker = window.Worker;

    try {
      window.Worker = jest.fn((url) => {
        if (url === "dupNodeWorker.js") {
          return {
            postMessage: jest.fn(function storeData(data) {
              this.receivedData = JSON.parse(JSON.stringify(data));
            }),
            addEventListener: jest.fn(function emitUnchanged(event, callback) {
              if (event === "message") {
                // Worker returns the data as-is (no transformation)
                callback({data: this.receivedData});
              }
            }),
          };
        }
        return originalWorker(url);
      });

      graphDupNode.setConfig({
        dealDataByWorker: "dupNodeWorker.js",
        render: () => {},
        prepareData: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      graphDupNode.setUtils();

      // Set up initial state with an existing node
      const existingNode = {id: "node-1", label: "existing"};
      graphDupNode.data = {
        nodes: [existingNode],
        links: [],
      };
      graphDupNode.nodeLinkIndex = {
        "node-1": existingNode,
      };

      // Prepare appended data with a duplicate node ID but different properties
      const appendData = {
        nodes: [{id: "node-1", label: "incoming"}],
        links: [],
      };

      let callbackInvoked = false;
      const testCallback = jest.fn(() => {
        callbackInvoked = true;
      });

      graphDupNode.utils.dealDataByWorker.call(
        graphDupNode,
        appendData,
        "dupNodeWorker.js",
        testCallback,
        false, // override = false (append mode)
      );

      expect(testCallback).toHaveBeenCalled();
      expect(callbackInvoked).toBe(true);

      // Verify the existing node is still in the index (not replaced by incoming duplicate)
      expect(graphDupNode.nodeLinkIndex["node-1"]).toBeDefined();
      expect(graphDupNode.nodeLinkIndex["node-1"].label).toBe("existing");
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Malformed Worker response preserves index and falls back to parsed data", () => {
    const graphMalformed = new NetJSONGraphCore("test");
    graphMalformed.event = graphMalformed.utils.createEvent();

    const originalWorker = window.Worker;
    const existingIndex = {
      "existing-node": {id: "existing-node"},
    };

    try {
      window.Worker = jest.fn(() => ({
        postMessage: jest.fn(),
        addEventListener: jest.fn((event, callback) => {
          if (event === "message") {
            callback({data: {nodes: [null], links: []}});
          }
        }),
      }));

      graphMalformed.setConfig({
        dealDataByWorker: "malformedWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      graphMalformed.setUtils();
      graphMalformed.nodeLinkIndex = existingIndex;

      const testCallback = jest.fn();

      expect(() => {
        graphMalformed.utils.dealDataByWorker.call(
          graphMalformed,
          {nodes: [{id: "parsed-node"}], links: []},
          "malformedWorker.js",
          testCallback,
          true,
        );
      }).not.toThrow();

      expect(graphMalformed.nodeLinkIndex).toBe(existingIndex);
      expect(testCallback).toHaveBeenCalledWith();
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test K: Primitive Worker response invokes callback without modifying graph data", () => {
    // Regression test: a Worker can send primitive acknowledgements like "done" or true.
    // The callback should be invoked even for primitive responses, and the graph data
    // should not be replaced or modified.
    const graphAck = new NetJSONGraphCore("test");
    graphAck.event = graphAck.utils.createEvent();

    const originalWorker = window.Worker;

    try {
      window.Worker = jest.fn((url) => {
        if (url === "primitiveWorker.js") {
          return {
            postMessage: jest.fn(function (data) {
              this.receivedData = JSON.parse(JSON.stringify(data));
            }),
            addEventListener: jest.fn((event, callback) => {
              if (event === "message") {
                // Worker responds with a primitive string acknowledgement
                callback({data: "done"});
              }
            }),
          };
        }
        return originalWorker(url);
      });

      graphAck.setConfig({
        dealDataByWorker: "primitiveWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      graphAck.setUtils();

      // Set up initial state with some data
      const initialNodes = [{id: "node-A", label: "Node A"}];
      const initialLinks = [];
      graphAck.data = {
        nodes: initialNodes,
        links: initialLinks,
      };

      // Store initial data for later comparison
      const initialDataSnapshot = JSON.parse(JSON.stringify(graphAck.data));

      let callbackInvoked = false;
      const testCallback = jest.fn(() => {
        callbackInvoked = true;
      });

      // Send data to Worker, which will respond with a primitive "done"
      graphAck.utils.dealDataByWorker.call(
        graphAck,
        {nodes: [{id: "node-B"}], links: []},
        "primitiveWorker.js",
        testCallback,
        true, // override = true
      );

      // Verify callback was invoked even though response was primitive
      expect(testCallback).toHaveBeenCalled();
      expect(callbackInvoked).toBe(true);

      // Verify graph data was not modified by the primitive response
      // (the primitive response is just an acknowledgement, not graph data)
      expect(graphAck.data.nodes).toStrictEqual(initialDataSnapshot.nodes);
      expect(graphAck.data.links).toStrictEqual(initialDataSnapshot.links);
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test L: Primitive Worker response without callback updates metadata", () => {
    // Regression test: when a Worker sends a primitive response and there's no callback,
    // the system should still call updateMetadata if the current graph is valid NetJSON.
    const graphAckNoCallback = new NetJSONGraphCore("test");
    graphAckNoCallback.event = graphAckNoCallback.utils.createEvent();

    const originalWorker = window.Worker;
    const updateMetadataSpy = jest.fn();

    try {
      window.Worker = jest.fn((url) => {
        if (url === "primitiveWorker.js") {
          return {
            postMessage: jest.fn(() => {}),
            addEventListener: jest.fn((event, callback) => {
              if (event === "message") {
                // Worker responds with a primitive boolean acknowledgement
                callback({data: true});
              }
            }),
          };
        }
        return originalWorker(url);
      });

      graphAckNoCallback.setConfig({
        dealDataByWorker: "primitiveWorker.js",
        render: () => {},
        afterUpdate: () => {},
        onRender: () => {},
        onReady: () => {},
        onLoad: () => {},
        onInit: () => {},
        onUpdate: () => {},
      });
      graphAckNoCallback.setUtils();

      // Replace updateMetadata with a spy to verify it gets called
      graphAckNoCallback.utils.updateMetadata = updateMetadataSpy;

      // Set up initial valid NetJSON data
      graphAckNoCallback.data = {
        nodes: [{id: "node-X"}],
        links: [],
      };

      // Send data to Worker with NO callback, primitive response expected
      graphAckNoCallback.utils.dealDataByWorker.call(
        graphAckNoCallback,
        {nodes: [{id: "node-Y"}], links: []},
        "primitiveWorker.js",
        undefined, // no callback
        false, // append mode
      );

      // Verify updateMetadata was called even though response was primitive
      // (the metadata update ensures UI consistency for valid NetJSON)
      expect(updateMetadataSpy).toHaveBeenCalled();
    } finally {
      window.Worker = originalWorker;
    }
  });

  test("Test M: nodeLinkIndex retains numeric zero node IDs after sync", () => {
    // Regression test: synchronizeNodeLinkIndex() must not skip nodes with ID = 0.
    // The truthiness check "if (node.id)" would skip 0, breaking real-time node
    // movement and other features that look up nodes by ID in the index.
    const graphZeroID = new NetJSONGraphCore("test");
    graphZeroID.event = graphZeroID.utils.createEvent();

    // Set up initial data with a node whose ID is numeric 0
    const zeroNode = {
      id: 0,
      label: "Node Zero",
      properties: {location: {lat: 10, lng: 20}},
    };
    const otherNode = {id: "other", label: "Other Node"};

    graphZeroID.data = {
      nodes: [zeroNode, otherNode],
      links: [{source: 0, target: "other"}],
    };

    // Synchronize the index (simulating what happens after a merge/append)
    graphZeroID.utils.synchronizeNodeLinkIndex(graphZeroID);

    // Verify the zero-ID node is in the index
    expect(graphZeroID.nodeLinkIndex[0]).toBeDefined();
    expect(graphZeroID.nodeLinkIndex[0]).toBe(zeroNode);

    // Verify the other node is also indexed
    expect(graphZeroID.nodeLinkIndex.other).toBe(otherNode);

    // Verify the link is indexed
    expect(graphZeroID.nodeLinkIndex["0~other"]).toBeDefined();

    // Verify that accessing the zero-ID node by its index works (simulating
    // real-time node movement or other features that use the index)
    const lookedUpNode = graphZeroID.nodeLinkIndex[0];
    expect(lookedUpNode.id).toBe(0);
    expect(lookedUpNode.label).toBe("Node Zero");
  });
});

describe("Test netjsongraph JSONParamParse", () => {
  test("Perform different operations to call NetJSONDataParse function according to different Param types.", () => {
    const {JSONParamParse} = graph.utils;

    JSONParamParse(JSONFILE).then((data) => {
      expect(data).toEqual(JSONData);
    });
    JSONParamParse("false").catch((e) => {
      expect(e).toMatch("Fetch json file wrong!");
    });

    const json = {
      test: true,
    };

    JSONParamParse(json).then((data) => {
      expect(data).toBe(json);
    });
  });
});

describe("Test paginatedDataParse", () => {
  const {paginatedDataParse} = graph.utils;
  test("Should return the data", () => {
    paginatedDataParse.call(graph, param).then((data) => {
      expect(data).toEqual({
        nodes: [
          {id: "1"},
          {id: "2"},
          {id: "3"},
          {id: "4"},
          {id: "5"},
          {id: "6"},
        ],
        links: [],
      });
    });
  });
});

describe("Test netjsongraph searchElements", () => {
  test("Add search function for new elements.", () => {
    const searchFunc = graph.utils.searchElements.call(graph, "test");

    window.history.pushState({searchValue: ""}, "");
    searchFunc("false").catch((e) => {
      expect(e).toMatch("Fetch json file wrong!");
    });
  });

  test("Search same key.", () => {
    const searchFunc = graph.utils.searchElements.call(graph, "test");
    const key = "false";

    window.history.pushState({searchValue: key}, "");
    searchFunc(key);
  });
});

describe("Test netjsongraph properties", () => {
  const map = new NetJSONGraphCore(JSONFILE);
  const jsonData = {
    nodes: [],
    links: [],
  };

  beforeAll(() => {
    map.event = map.utils.createEvent();
    map.setConfig({
      render: () => {},
      onInit() {
        return this.config;
      },
      onRender() {
        return this.config;
      },
      onUpdate() {
        return this.config;
      },
      afterUpdate() {
        return this.config;
      },
      onLoad() {
        return this.config;
      },
    });
    map.setUtils();
    map.render();
  });

  test("netjsongraph.js JSONParam and data properties -- single json init.", () => {
    expect(map.JSONParam).toEqual([JSONFILE]);
    expect(map.data).toEqual(JSONData);

    // append data. data won't be dealed.
    map.utils.JSONDataUpdate.call(map, jsonData, false, false).then(() => {
      expect(map.JSONParam).toEqual([JSONFILE, jsonData]);
      expect(map.data).toEqual(
        Object.assign(JSONData, jsonData, {
          nodes: JSONData.nodes.concat(jsonData.nodes),
          links: JSONData.links.concat(jsonData.links),
        }),
      );
    });

    const searchFunc = map.utils.searchElements.call(map, "");
    // override data.
    searchFunc(JSONFILE).then(() => {
      expect(map.JSONParam).toEqual([JSONFILE]);
      expect(map.data).toEqual(JSONData);
    });
  });
});

describe("Test netjsongraph GeoJSON properties", () => {
  const geoJSONData = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: {
          type: "Point",
          coordinates: [17.764892578124996, 46.01222384063236],
        },
      },
    ],
  };
  const map = new NetJSONGraphCore(geoJSONData);

  beforeAll(() => {
    map.event = map.utils.createEvent();
    map.setConfig({
      render: () => {},
      onInit() {
        return this.config;
      },
      onRender() {
        return this.config;
      },
      onUpdate() {
        return this.config;
      },
      afterUpdate() {
        return this.config;
      },
      onLoad() {
        return this.config;
      },
    });
    map.setUtils();
    map.render();
  });

  test("Parse the data in correct format", () => {
    const converted = map.utils.geojsonToNetjson(geoJSONData);
    expect(map.JSONParam).toEqual([geoJSONData]);
    expect(map.data).toEqual(converted);
    expect(map.type).toEqual("geojson");
  });

  test("Update GeoJSON data dynamically", () => {
    const originalConverted = map.utils.geojsonToNetjson(geoJSONData);
    expect(map.data).toEqual(originalConverted);
    const newGeoJSON = {
      type: "FeatureCollection",
      features: [],
    };
    return map.utils.JSONDataUpdate.call(map, newGeoJSON, true).then(() => {
      // After update, library keeps original GeoJSON format internally
      expect(map.data).toEqual(newGeoJSON);
    });
  });
});

describe("Test when invalid data is passed", () => {
  const map = new NetJSONGraphCore({});
  beforeAll(() => {
    map.event = map.utils.createEvent();
    map.setConfig({
      render: () => {},
      onInit() {
        return this.config;
      },
      onRender() {
        return this.config;
      },
      onUpdate() {
        return this.config;
      },
      afterUpdate() {
        return this.config;
      },
      onLoad() {
        return this.config;
      },
    });
    map.setUtils();
    map.render();
    global.console.error = jest.fn();
  });

  afterEach(() => {
    console.error.mockClear();
  });

  test("Handle the error", async () => {
    await map.render();
    expect(console.error).toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(
      new Error("Invalid data format!"),
    );
  });
});

describe("generateMapOption - node processing and dynamic styling", () => {
  let self;
  beforeEach(() => {
    self = {
      config: {
        mapOptions: {
          nodeConfig: {
            type: "scatter",
            nodeStyle: {},
            nodeSize: undefined,
            label: {},
            emphasis: {},
          },
          linkConfig: {},
          baseOptions: {},
          clusterConfig: {},
        },
        mapTileConfig: [{}],
        nodeCategories: [],
      },
      utils: {
        getNodeStyle: jest.fn(() => ({
          nodeEmphasisConfig: {nodeStyle: {}, nodeSize: 10},
          nodeSizeConfig: 10,
        })),
        getLinkStyle: jest.fn(() => ({
          linkStyleConfig: {},
          linkEmphasisConfig: {linkStyle: {}},
        })),
        parseUrlFragments: jest.fn(),
        setupHashChangeHandler: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
    };
  });

  test("uses updated flat node locations for link coordinates after node movement", () => {
    const render = new NetJSONGraphRender();
    const util = new NetJSONGraphUtil();
    const source = {
      id: "source",
      properties: {location: {lat: 10, lng: 20}},
    };
    const target = {
      id: "target",
      properties: {location: {lat: 30, lng: 40}},
    };
    const link = {source: "source", target: "target"};
    const flatNodes = {
      source: JSON.parse(JSON.stringify(source)),
      target: JSON.parse(JSON.stringify(target)),
    };
    const newLocation = {lat: 11, lng: 21};

    self.utils.fastDeepCopy = (value) => JSON.parse(JSON.stringify(value));
    self.data = {flatNodes};
    self.nodeLinkIndex = {source, target};
    self.echarts = {
      getOption: jest.fn(() => ({
        series: [
          {
            type: "scatter",
            data: [
              {
                node: source,
                value: [
                  source.properties.location.lng,
                  source.properties.location.lat,
                ],
              },
            ],
          },
        ],
      })),
      setOption: jest.fn(),
    };

    util.moveNodeInRealTime.call(self, "source", newLocation);

    const option = render.generateMapOption(
      {nodes: [source, target], links: [link], flatNodes},
      self,
    );
    const linkSeries = option.series.find((series) => series.type === "lines");

    expect(linkSeries.data[0].coords).toEqual([
      [newLocation.lng, newLocation.lat],
      [40, 30],
    ]);
  });

  test("skips links with missing endpoint locations and preserves zero coordinates", () => {
    const render = new NetJSONGraphRender();
    self.utils.fastDeepCopy = (value) => JSON.parse(JSON.stringify(value));
    const invalid = {id: "invalid", properties: {}};
    const valid = {
      id: "valid",
      properties: {location: {lat: 0, lng: 0}},
    };

    const option = render.generateMapOption(
      {
        nodes: [invalid, valid],
        links: [{source: "invalid", target: "valid"}],
      },
      self,
    );

    const nodeSeries = option.series.find(
      (series) => series.type === "scatter",
    );
    const linkSeries = option.series.find((series) => series.type === "lines");

    expect(nodeSeries.data).toEqual(
      expect.arrayContaining([expect.objectContaining({value: [0, 0]})]),
    );
    expect(linkSeries.data).toHaveLength(0);
    expect(self.utils.getLinkStyle).not.toHaveBeenCalled();
  });

  describe("color function", () => {
    test("cluster color", () => {
      const render = new NetJSONGraphRender();
      const params = {
        data: {cluster: true, itemStyle: {color: "specified_cluster_color"}},
      };
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const colorFn = option.series[0].itemStyle.color;
      expect(colorFn(params)).toBe("specified_cluster_color");
    });
    test("node category color", () => {
      self.config.nodeCategories = [
        {name: "myCategory", nodeStyle: {color: "category_color"}},
      ];
      const render = new NetJSONGraphRender();
      const params = {data: {node: {category: "myCategory"}}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const colorFn = option.series[0].itemStyle.color;
      expect(colorFn(params)).toBe("category_color");
    });
    test("node category fallback", () => {
      self.config.nodeCategories = [];
      self.config.mapOptions.nodeConfig.nodeStyle.color = "default_node_color";
      const render = new NetJSONGraphRender();
      const params = {data: {node: {category: "someCategory"}}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const colorFn = option.series[0].itemStyle.color;
      expect(colorFn(params)).toBe("default_node_color");
    });
    test("default node color", () => {
      self.config.mapOptions.nodeConfig.nodeStyle.color = "default_node_color";
      const render = new NetJSONGraphRender();
      const params = {data: {node: {}}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const colorFn = option.series[0].itemStyle.color;
      expect(colorFn(params)).toBe("default_node_color");
    });
    test("absolute default color", () => {
      delete self.config.mapOptions.nodeConfig.nodeStyle.color;
      const render = new NetJSONGraphRender();
      const params = {data: {node: {}}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const colorFn = option.series[0].itemStyle.color;
      expect(colorFn(params)).toBe("#6c757d");
    });
  });

  describe("symbolSize function", () => {
    test("cluster size configured", () => {
      self.config.mapOptions.clusterConfig.symbolSize = 40;
      const render = new NetJSONGraphRender();
      const params = {data: {cluster: true}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const sizeFn = option.series[0].symbolSize;
      expect(sizeFn(null, params)).toBe(40);
    });
    test("cluster size default", () => {
      delete self.config.mapOptions.clusterConfig.symbolSize;
      const render = new NetJSONGraphRender();
      const params = {data: {cluster: true}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const sizeFn = option.series[0].symbolSize;
      expect(sizeFn(null, params)).toBe(30);
    });
    test("node size specific number", () => {
      self.utils.getNodeStyle = jest.fn(() => ({nodeSizeConfig: 25}));
      const render = new NetJSONGraphRender();
      const params = {data: {node: {foo: "bar"}}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const sizeFn = option.series[0].symbolSize;
      expect(sizeFn(null, params)).toBe(25);
    });
    test("node size default configured", () => {
      self.utils.getNodeStyle = jest.fn(() => ({nodeSizeConfig: {}}));
      self.config.mapOptions.nodeConfig.nodeSize = 22;
      const render = new NetJSONGraphRender();
      const params = {data: {node: {foo: "bar"}}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const sizeFn = option.series[0].symbolSize;
      expect(sizeFn(null, params)).toBe(22);
    });
    test("node size default fallback", () => {
      self.utils.getNodeStyle = jest.fn(() => ({nodeSizeConfig: {}}));
      delete self.config.mapOptions.nodeConfig.nodeSize;
      const render = new NetJSONGraphRender();
      const params = {data: {node: {foo: "bar"}}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const sizeFn = option.series[0].symbolSize;
      expect(sizeFn(null, params)).toBe(17);
    });
    test("overall default configured", () => {
      self.config.mapOptions.nodeConfig.nodeSize = 15;
      const render = new NetJSONGraphRender();
      const params = {data: {}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const sizeFn = option.series[0].symbolSize;
      expect(sizeFn(null, params)).toBe(15);
    });
    test("overall default fallback", () => {
      delete self.config.mapOptions.nodeConfig.nodeSize;
      const render = new NetJSONGraphRender();
      const params = {data: {}};
      const option = render.generateMapOption({nodes: [], links: []}, self);
      const sizeFn = option.series[0].symbolSize;
      expect(sizeFn(null, params)).toBe(17);
    });
  });
});

describe("Test when more data is present than maxPointsFetched", () => {
  const data = {
    nodes: [
      {
        id: "1",
      },
      {
        id: "2",
      },
      {
        id: "3",
      },
      {
        id: "4",
      },
      {
        id: "5",
      },
    ],
    links: [
      {source: "1", target: "2", cost: 1},
      {source: "2", target: "3", cost: 1},
      {source: "3", target: "4", cost: 1},
      {source: "4", target: "5", cost: 1},
      {source: "5", target: "1", cost: 1},
    ],
  };
  const map = new NetJSONGraphCore(data);
  beforeAll(() => {
    map.event = map.utils.createEvent();
    map.setConfig({
      maxPointsFetched: 3,
      render: () => {},
      onInit() {
        return this.config;
      },
      onRender() {
        return this.config;
      },
      onUpdate() {
        return this.config;
      },
      afterUpdate() {
        return this.config;
      },
      onLoad() {
        return this.config;
      },
    });
    map.setUtils();
    map.render();
  });

  test("Set hasMoreData to true", () => {
    expect(map.hasMoreData).toEqual(true);
    expect(map.data.links.length).toEqual(2);
  });

  test("Test getBBoxData", async () => {
    const {getBBoxData} = map.utils;
    const bounds = {
      _northEast: {
        lat: 23,
        lng: 46,
      },
      _southWest: {
        lat: 22,
        lng: 45,
      },
    };
    const res = await getBBoxData.call(map, "api/data", bounds);
    expect(res).toEqual({
      nodes: [{id: "1"}, {id: "2"}],
      links: [],
    });
  });
});

describe("Test clustering", () => {
  let container;
  let originalPrototype;

  beforeEach(() => {
    originalPrototype = Object.getPrototypeOf(NetJSONGraphRender.prototype);
  });

  afterEach(() => {
    Object.setPrototypeOf(NetJSONGraphRender.prototype, originalPrototype);
  });

  const setUp = (map) => {
    Object.setPrototypeOf(NetJSONGraphRender.prototype, map.utils);
    map.utils = new NetJSONGraphRender();
    map.echarts = {
      setOption: () => {},
      appendData: jest.fn(),
      _api: {
        getCoordinateSystems: () => [{getLeaflet: () => map.leaflet}],
      },
    };
    map.utils.echarts = map.echarts;
    map.event = map.utils.createEvent();
    map.setConfig({
      render: map.utils.mapRender,
      onInit() {
        return this.config;
      },
      onRender() {
        return this.config;
      },
      onUpdate() {
        return this.config;
      },
      afterUpdate() {
        return this.config;
      },
      onLoad() {
        return this.config;
      },
      el: "#map",
      clustering: true,
      clusteringThreshold: 2,
    });
    map.setUtils();
    map.render();
    container = document.createElement("div");
    container.setAttribute("id", "map");
  };
  test("Test the created clusters", () => {
    const data = {
      nodes: [
        {
          id: "1",
          location: {lng: 24.5, lat: 45.3895},
          properties: {_featureType: "Point"},
        },
        {
          id: "2",
          location: {lng: 24.5, lat: 45.1895},
          properties: {_featureType: "Point"},
        },
        {
          id: "3",
          location: {lng: 28, lat: 47.3895},
          properties: {_featureType: "Point"},
        },
        {
          id: "4",
          location: {lng: 32, lat: 41.3895},
          properties: {_featureType: "Point"},
        },
      ],
      links: [
        {
          source: "1",
          target: "3",
          cost: 1,
        },
        {
          source: "3",
          target: "4",
          cost: 1,
        },
      ],
    };

    const map = new NetJSONGraphCore(data);

    setUp(map);

    document.body.appendChild(container);

    map.leaflet = L.map("map", {
      center: [51.505, -0.09],
      zoom: 5,
      maxZoom: 5,
    });
    map.data = data;
    const clusterObj = map.utils.makeCluster(map);

    expect(clusterObj.clusters.length).toEqual(1);
    expect(clusterObj.clusters[0].childNodes.length).toBeGreaterThan(1);
    expect(clusterObj.nonClusterNodes.length).toBeGreaterThan(0);
    expect(clusterObj.nonClusterLinks.length).toEqual(1);
    document.body.removeChild(container);
  });

  test("mapRender refreshes flatNodes coordinates after makeCluster while retaining bbox entries", () => {
    const render = new NetJSONGraphRender();
    const movedNode = {
      id: "A",
      location: {lat: 10, lng: 20},
      properties: {location: {lat: 10, lng: 20}},
    };
    const bboxNode = {
      id: "B",
      location: {lat: 30, lng: 40},
      properties: {location: {lat: 30, lng: 40}},
    };
    const mapData = {
      nodes: [movedNode],
      links: [{source: "A", target: "B"}],
      flatNodes: {
        A: JSON.parse(JSON.stringify(movedNode)),
        B: JSON.parse(JSON.stringify(bboxNode)),
      },
    };

    let zoomEndHandler;
    const mockLeaflet = {
      getZoom: jest.fn(() => 5),
      getMaxZoom: jest.fn(() => 18),
      setView: jest.fn(),
      on: jest.fn((event, handler) => {
        if (event === "zoomend") {
          zoomEndHandler = handler;
        }
      }),
    };
    const mockSelf = {
      el: {classList: {add: jest.fn()}},
      data: mapData,
      hasMoreData: false,
      bboxData: {nodes: [], links: []},
      config: {
        mapTileConfig: [{urlTemplate: "https://example.com/{z}/{x}/{y}.png"}],
        clustering: true,
        clusteringThreshold: 0,
        disableClusteringAtLevel: 10,
        afterUpdate: jest.fn(),
      },
      event: {emit: jest.fn()},
      leaflet: mockLeaflet,
      echarts: {
        setOption: jest.fn(),
        on: jest.fn(),
        _api: {
          getCoordinateSystems: jest.fn(() => [
            {getLeaflet: () => mockLeaflet},
          ]),
        },
      },
      utils: {
        isGeoJSON: jest.fn(() => false),
        echartsSetOption: jest.fn(),
        parseUrlFragments: jest.fn(),
        setupHashChangeHandler: jest.fn(),
        fastDeepCopy: (obj) => JSON.parse(JSON.stringify(obj)),
        makeCluster: jest.fn((s) => {
          s.data.nodes[0].location = {lat: 12.5, lng: 22.5};
          s.data.nodes[0].properties.location = {lat: 12.5, lng: 22.5};
          return {
            clusters: [],
            nonClusterNodes: s.data.nodes,
            nonClusterLinks: s.data.links,
          };
        }),
        generateMapOption: jest.fn(() => ({series: []})),
        updateLabelVisibility: jest.fn(),
        clearHighlight: jest.fn(),
        synchronizeNodeLinkIndex: jest.fn(),
      },
    };

    render.mapRender(mapData, mockSelf);

    expect(mapData.flatNodes.A.properties.location).toEqual({
      lat: 12.5,
      lng: 22.5,
    });
    expect(mapData.flatNodes.B.properties.location).toEqual({
      lat: 30,
      lng: 40,
    });

    // Verify zoomend redraw also refreshes flatNodes coordinates
    mockSelf.utils.makeCluster.mockImplementationOnce((s) => {
      s.data.nodes[0].location = {lat: 15, lng: 25};
      s.data.nodes[0].properties.location = {lat: 15, lng: 25};
      return {
        clusters: [],
        nonClusterNodes: s.data.nodes,
        nonClusterLinks: s.data.links,
      };
    });
    zoomEndHandler();

    expect(mapData.flatNodes.A.properties.location).toEqual({
      lat: 15,
      lng: 25,
    });
    expect(mapData.flatNodes.B.properties.location).toEqual({
      lat: 30,
      lng: 40,
    });
  });

  test("Test the categorization of clusters", () => {
    const data = {
      nodes: [
        {
          id: "1",
          location: {lng: 24.5, lat: 45.3895},
          properties: {
            _featureType: "Point",
            status: "up",
          },
        },
        {
          id: "2",
          location: {lng: 24.5, lat: 45.1895},
          properties: {
            _featureType: "Point",
            status: "down",
          },
        },
        {
          id: "3",
          location: {lng: 28, lat: 47.3895},
          properties: {
            _featureType: "Point",
            status: "up",
          },
        },
        {
          id: "4",
          location: {lng: 32, lat: 41.3895},
          properties: {
            _featureType: "Point",
            status: "up",
          },
        },
        {
          id: "5",
          location: {lng: 24.5, lat: 45.191},
          properties: {
            _featureType: "Point",
            status: "down",
          },
        },
      ],
      links: [],
    };

    const map = new NetJSONGraphCore(data);

    setUp(map);
    map.setConfig({
      clusteringAttribute: "status",
      clusterRadius: 100000,
      nodeCategories: [
        {
          name: "down",
          nodeStyle: {
            color: "#c92517",
          },
        },
        {
          name: "up",
          nodeStyle: {
            color: "#1ba619",
          },
        },
      ],
    });
    map.render();
    document.body.appendChild(container);
    map.leaflet = L.map("map", {
      center: [51.505, -0.09],
      zoom: 5,
      maxZoom: 5,
    });
    map.data = data;
    const clusterObj = map.utils.makeCluster(map);
    expect(clusterObj.clusters.length).toEqual(2);
    const upCluster = clusterObj.clusters.find(
      (c) => c.itemStyle && c.itemStyle.color === "#1ba619",
    );
    const downCluster = clusterObj.clusters.find(
      (c) => c.itemStyle && c.itemStyle.color === "#c92517",
    );
    expect(upCluster).toBeDefined();
    expect(upCluster.childNodes.length).toBeGreaterThan(1);
    expect(downCluster).toBeDefined();
    expect(downCluster.childNodes.length).toBeGreaterThan(1);
    document.body.removeChild(container);
  });

  test("appendData correctly appends NetJSON nodes", () => {
    const data = {
      nodes: [
        {
          id: "1",
          location: {lng: 27.7648, lat: 46.0122},
          properties: {
            _featureType: "Point",
            status: "up",
          },
        },
      ],
      links: [],
    };
    const map = new NetJSONGraphCore(data);
    setUp(map);
    document.body.appendChild(container);
    map.leaflet = L.map("map", {
      center: [51.505, -0.09],
      zoom: 5,
      maxZoom: 5,
    });
    // Ensure base data exists to merge into
    map.data = {nodes: [], links: []};
    map.activeHighlightedElements = [
      {
        key: "node:stale",
        type: "node",
        data: {id: "stale"},
        action: {seriesIndex: 0, dataIndex: 0},
      },
    ];
    map.utils.appendData(data, map);

    // Ensure echarts.appendData was called since appendData now routes through
    // the NetJSON-only path.
    expect(map.echarts.appendData).toHaveBeenCalled();
    expect(map.activeHighlightedElements).toEqual([]);
    document.body.removeChild(container);
  });

  test("renders links between previously loaded and newly appended nodes", () => {
    const map = new NetJSONGraphCore({nodes: [], links: []});
    setUp(map);
    document.body.appendChild(container);
    map.leaflet = L.map("map", {
      center: [51.505, -0.09],
      zoom: 5,
      maxZoom: 5,
    });

    const existingNode = {
      id: "A",
      properties: {location: {lat: 10, lng: 20}},
    };
    const newNode = {
      id: "B",
      properties: {location: {lat: 30, lng: 40}},
    };
    const link = {source: "A", target: "B"};

    map.data = {
      nodes: [existingNode],
      links: [],
      flatNodes: {A: existingNode},
    };

    map.utils.appendData(
      {
        nodes: [newNode],
        links: [link],
        flatNodes: {B: newNode},
      },
      map,
    );

    expect(map.echarts.appendData).toHaveBeenCalledWith(
      expect.objectContaining({
        seriesIndex: 1,
        data: expect.arrayContaining([
          expect.objectContaining({
            coords: [
              [20, 10],
              [40, 30],
            ],
            link,
          }),
        ]),
      }),
    );
    document.body.removeChild(container);
  });

  test("appendData recalculates link counts across retained and incoming nodes", () => {
    const map = new NetJSONGraphCore({nodes: [], links: []});
    setUp(map);
    document.body.appendChild(container);
    map.leaflet = L.map("map", {
      center: [51.505, -0.09],
      zoom: 5,
      maxZoom: 5,
    });

    const nodeA = {
      id: "A",
      properties: {location: {lat: 10, lng: 20}},
      linkCount: 0,
    };
    const nodeB = {
      id: "B",
      properties: {location: {lat: 30, lng: 40}},
      linkCount: 1,
    };
    const nodeC = {
      id: "C",
      properties: {location: {lat: 50, lng: 60}},
      linkCount: 1,
    };

    map.data = {
      nodes: [nodeA],
      links: [],
      flatNodes: {A: nodeA},
    };

    map.utils.appendData(
      {
        nodes: [nodeB, nodeC],
        links: [
          {source: "B", target: "C"},
          {source: "B", target: "A"},
        ],
        flatNodes: {B: nodeB, C: nodeC},
      },
      map,
    );

    const counts = Object.fromEntries(
      map.data.nodes.map((node) => [node.id, node.linkCount]),
    );
    expect(counts).toEqual({A: 1, B: 2, C: 1});
    document.body.removeChild(container);
  });

  test("renders first appended links without a prebuilt flatNodes cache", () => {
    const map = new NetJSONGraphCore({nodes: [], links: []});
    setUp(map);
    document.body.appendChild(container);
    map.leaflet = L.map("map", {
      center: [51.505, -0.09],
      zoom: 5,
      maxZoom: 5,
    });

    const existingNode = {
      id: "A",
      properties: {location: {lat: 10, lng: 20}},
    };
    const newNode = {
      id: "B",
      properties: {location: {lat: 30, lng: 40}},
    };
    const link = {source: "A", target: "B"};

    map.data = {
      nodes: [existingNode],
      links: [],
    };

    map.utils.appendData(
      {
        nodes: [newNode],
        links: [link],
        flatNodes: {B: newNode},
      },
      map,
    );

    expect(map.echarts.appendData).toHaveBeenCalledWith(
      expect.objectContaining({
        seriesIndex: 1,
        data: expect.arrayContaining([
          expect.objectContaining({
            coords: [
              [20, 10],
              [40, 30],
            ],
            link,
          }),
        ]),
      }),
    );
    document.body.removeChild(container);
  });

  test("skips appended links with unlocated endpoints", () => {
    const map = new NetJSONGraphCore({nodes: [], links: []});
    setUp(map);
    map.data = {nodes: [], links: []};
    document.body.appendChild(container);
    map.leaflet = L.map("map", {
      center: [51.505, -0.09],
      zoom: 5,
      maxZoom: 5,
    });

    const locatedNode = {
      id: "B",
      properties: {location: {lat: 10, lng: 20}},
    };
    const unlocatedNode = {id: "C"};

    expect(() =>
      map.utils.appendData(
        {
          nodes: [locatedNode, unlocatedNode],
          links: [{source: "B", target: "C"}],
          flatNodes: {B: locatedNode, C: unlocatedNode},
        },
        map,
      ),
    ).not.toThrow();

    expect(map.echarts.appendData).toHaveBeenCalledWith(
      expect.objectContaining({seriesIndex: 1, data: []}),
    );
    document.body.removeChild(container);
  });
});

describe("Test disableClusteringAtLevel: 0", () => {
  let renderInstance;
  let mockSelf;
  let mockLeafletInstance;
  let mockGeoJSONLayer;

  beforeEach(() => {
    mockGeoJSONLayer = {
      addTo: jest.fn(),
      on: jest.fn(),
    };
    mockLeafletInstance = {
      on: jest.fn(),
      getZoom: jest.fn(),
      getBounds: jest.fn(),
      addLayer: jest.fn(),
      latLngToContainerPoint: jest.fn(() => ({x: 0, y: 0})),
      getPane: jest.fn(() => undefined),
      createPane: jest.fn(() => ({style: {}})),
    };

    jest.spyOn(L, "geoJSON").mockImplementation(() => mockGeoJSONLayer);
    jest.spyOn(L, "map").mockImplementation(() => mockLeafletInstance);
    jest.spyOn(L, "divIcon").mockImplementation(jest.fn());
    jest.spyOn(L, "point").mockImplementation(jest.fn());
    jest.spyOn(L, "circleMarker").mockImplementation(jest.fn());

    mockSelf = {
      type: "geojson",
      data: {type: "FeatureCollection", features: []},
      config: {
        clustering: true,
        disableClusteringAtLevel: 0,
        clusterRadius: 80,
        geoOptions: {},
        clusteringAttribute: null,
        prepareData: jest.fn((d) => d),
        onClickElement: jest.fn(),
        mapOptions: {},
        mapTileConfig: [{}],
      },
      leaflet: mockLeafletInstance,
      echarts: {
        setOption: jest.fn(),
        on: jest.fn(),
        _api: {
          getCoordinateSystems: () => [{getLeaflet: () => mockLeafletInstance}],
        },
      },
      utils: {
        deepMergeObj: jest.fn((obj1, obj2) => ({...obj1, ...obj2})),
        isGeoJSON: jest.fn(() => true),
        geojsonToNetjson: jest.fn(() => ({nodes: [], links: []})),
        generateMapOption: jest.fn(() => ({series: []})),
        echartsSetOption: jest.fn(),
        makeCluster: jest.fn(() => ({
          clusters: [{id: "cluster1", childNodes: [{id: "node1"}]}],
          nonClusterNodes: [],
          nonClusterLinks: [],
        })),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        setupHashChangeHandler: jest.fn(),
        parseUrlFragments: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
      event: {
        emit: jest.fn(),
      },
      el: document.createElement("div"),
    };

    renderInstance = new NetJSONGraphRender();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("should disable clustering when disableClusteringAtLevel is 0 and initial zoom is 0", () => {
    mockSelf.leaflet.getZoom.mockReturnValue(0);
    renderInstance.mapRender(mockSelf.data, mockSelf);

    expect(mockSelf.config.clustering).toBe(true);
    expect(mockSelf.config.disableClusteringAtLevel).toBe(0);
    expect(mockSelf.leaflet.getZoom()).toBe(0);

    // No polygon features supplied, so no GeoJSON layer should be added
    expect(mockGeoJSONLayer.addTo).not.toHaveBeenCalled();
  });

  test("should disable clustering when disableClusteringAtLevel is 0 and initial zoom is greater than 0", () => {
    mockSelf.leaflet.getZoom.mockReturnValue(1);
    renderInstance.mapRender(mockSelf.data, mockSelf);

    expect(mockSelf.config.clustering).toBe(true);
    expect(mockSelf.config.disableClusteringAtLevel).toBe(0);
    expect(mockSelf.leaflet.getZoom()).toBe(1);

    // No polygon features supplied, so no GeoJSON layer should be added
    expect(mockGeoJSONLayer.addTo).not.toHaveBeenCalled();
  });

  test("updates the control theme when switching between map and graph", () => {
    mockSelf.leaflet.getZoom.mockReturnValue(1);
    mockSelf.utils.generateGraphOption = jest.fn(() => ({series: []}));
    Object.assign(mockSelf.utils, {_propagateGraphZoom: jest.fn()});
    renderInstance.mapRender(mockSelf.data, mockSelf);
    expect(mockSelf.el.classList.contains("njg-map")).toBe(true);
    renderInstance.graphRender({nodes: [], links: []}, mockSelf);
    expect(mockSelf.el.classList.contains("njg-map")).toBe(false);
    renderInstance.mapRender(mockSelf.data, mockSelf);
    expect(mockSelf.el.classList.contains("njg-map")).toBe(true);
  });
});

describe("Test leaflet zoomend handler and zoom control state", () => {
  let renderInstance;
  let mockSelf;
  let mapContainer;

  function setZoomAndTrigger(map, zoom) {
    map.setZoom(zoom);
    map.fire("zoomend");
  }

  function getZoomControlButtons(type) {
    return document.querySelector(`.leaflet-control-zoom-${type}`);
  }

  beforeEach(() => {
    mapContainer = document.createElement("div");
    mapContainer.id = "test-map";
    // Leaflet won't render map without height and width
    mapContainer.style.width = "400px";
    mapContainer.style.height = "400px";
    document.body.appendChild(mapContainer);

    const leafletMap = L.map(mapContainer, {
      center: [0, 0],
      zoom: 2,
      minZoom: 1,
      maxZoom: 4,
      zoomControl: true,
    });

    mockSelf = {
      type: "geojson",
      data: {type: "FeatureCollection", features: []},
      config: {
        clustering: false,
        disableClusteringAtLevel: 0,
        geoOptions: {},
        clusteringAttribute: null,
        prepareData: jest.fn((d) => d),
        onClickElement: jest.fn(),
        mapOptions: {},
        mapTileConfig: [{}],
        showMapLabelsAtZoom: 3,
      },
      leaflet: leafletMap,
      echarts: {
        setOption: jest.fn(),
        on: jest.fn(),
        _api: {
          getCoordinateSystems: jest.fn(() => [{getLeaflet: () => leafletMap}]),
        },
      },
      utils: {
        deepMergeObj: jest.fn((obj1, obj2) => ({...obj1, ...obj2})),
        isGeoJSON: jest.fn(() => true),
        geojsonToNetjson: jest.fn(() => ({nodes: [], links: []})),
        generateMapOption: jest.fn(() => ({series: []})),
        echartsSetOption: jest.fn(),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        parseUrlFragments: jest.fn(),
        setupHashChangeHandler: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
      event: {
        emit: jest.fn(),
      },
      el: document.createElement("div"),
    };

    jest.spyOn(L, "geoJSON").mockImplementation(() => ({
      addTo: jest.fn(),
      on: jest.fn(),
    }));

    renderInstance = new NetJSONGraphRender();
  });

  afterEach(() => {
    mockSelf.leaflet.remove();
    document.body.removeChild(mapContainer);
    jest.restoreAllMocks();
  });

  test("should disable zoom-in at max zoom and enable zoom-out", () => {
    renderInstance.mapRender(mockSelf.data, mockSelf);
    setZoomAndTrigger(mockSelf.leaflet, mockSelf.leaflet.getMaxZoom());

    const zoomInBtn = getZoomControlButtons("in");
    const zoomOutBtn = getZoomControlButtons("out");

    expect(zoomInBtn.classList.contains("leaflet-disabled")).toBe(true);
    expect(zoomOutBtn.classList.contains("leaflet-disabled")).toBe(false);
  });

  test("should disable zoom-out at min zoom and enable zoom-in", () => {
    renderInstance.mapRender(mockSelf.data, mockSelf);
    setZoomAndTrigger(mockSelf.leaflet, mockSelf.leaflet.getMinZoom());

    const zoomInBtn = getZoomControlButtons("in");
    const zoomOutBtn = getZoomControlButtons("out");

    expect(zoomInBtn.classList.contains("leaflet-disabled")).toBe(false);
    expect(zoomOutBtn.classList.contains("leaflet-disabled")).toBe(true);
  });

  test("should enable both zoom-in and zoom-out at intermediate zoom", () => {
    renderInstance.mapRender(mockSelf.data, mockSelf);
    setZoomAndTrigger(mockSelf.leaflet, 3);

    const zoomInBtn = getZoomControlButtons("in");
    const zoomOutBtn = getZoomControlButtons("out");

    expect(zoomInBtn.classList.contains("leaflet-disabled")).toBe(false);
    expect(zoomOutBtn.classList.contains("leaflet-disabled")).toBe(false);
  });

  test("should disable zoom-in at float zoom value rounded to maxZoom", () => {
    renderInstance.mapRender(mockSelf.data, mockSelf);
    setZoomAndTrigger(mockSelf.leaflet, 3.9);

    const zoomInBtn = getZoomControlButtons("in");
    const zoomOutBtn = getZoomControlButtons("out");

    expect(zoomInBtn.classList.contains("leaflet-disabled")).toBe(true);
    expect(zoomOutBtn.classList.contains("leaflet-disabled")).toBe(false);
  });
});

describe("mapRender – polygon overlay & moveend bbox logic", () => {
  let renderInstance;
  let mockSelf;
  let mockLeaflet;
  let mockPolygonLayer;
  const capturedEvents = {};

  beforeEach(() => {
    mockPolygonLayer = {addTo: jest.fn().mockReturnThis(), on: jest.fn()};

    mockLeaflet = {
      on: jest.fn((evt, cb) => {
        capturedEvents[evt] = cb;
      }),
      getZoom: jest.fn(() => 2),
      getMinZoom: jest.fn(() => 1),
      getMaxZoom: jest.fn(() => 18),
      getBounds: jest.fn(() => ({/* dummy bounds */})),
      getPane: jest.fn(() => undefined),
      createPane: jest.fn(() => ({style: {}})),
      setView: jest.fn(),
      fitBounds: jest.fn(),
    };

    jest.spyOn(L, "geoJSON").mockImplementation(() => mockPolygonLayer);

    mockSelf = {
      el: document.createElement("div"),
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 1],
                  [0, 0],
                ],
              ],
            },
            properties: {},
          },
        ],
      },
      config: {
        clustering: false,
        disableClusteringAtLevel: 0,
        geoOptions: {},
        prepareData: jest.fn(),
        onClickElement: jest.fn(),
        mapOptions: {},
        mapTileConfig: [{}],
        showMapLabelsAtZoom: 3,
        loadMoreAtZoomLevel: 4,
      },
      leaflet: mockLeaflet,
      echarts: {
        setOption: jest.fn(),
        on: jest.fn(),
        _api: {
          getCoordinateSystems: jest.fn(() => [
            {getLeaflet: () => mockLeaflet},
          ]),
        },
      },
      utils: {
        isGeoJSON: jest.fn(() => true),
        geojsonToNetjson: jest.fn(() => ({
          nodes: [
            {
              id: "gjn_polygon_0",
              properties: {
                location: {lat: 0.5, lng: 0.5},
                _featureType: "Polygon",
                _featureIndex: 0,
              },
            },
          ],
          links: [],
        })),
        generateMapOption: jest.fn(() => ({series: [{data: []}]})),
        echartsSetOption: jest.fn((opt) => mockSelf.echarts.setOption(opt)),
        deepMergeObj: jest.fn((a, b) => ({...a, ...b})),
        getBBoxData: jest.fn(() =>
          Promise.resolve({
            nodes: [
              {id: "B", properties: {location: {lat: 10, lng: 20}}},
              {id: "C", properties: {location: {lat: 30, lng: 40}}},
            ],
            links: [{source: "B", target: "C"}],
          }),
        ),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        parseUrlFragments: jest.fn(),
        setupHashChangeHandler: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
      event: {emit: jest.fn()},
    };

    renderInstance = new NetJSONGraphRender();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    Object.keys(capturedEvents).forEach((k) => delete capturedEvents[k]);
  });

  test("renders polygon layer from GeoJSON features", () => {
    renderInstance.mapRender(mockSelf.data, mockSelf);

    expect(L.geoJSON).toHaveBeenCalled();
    expect(mockPolygonLayer.addTo).toHaveBeenCalledWith(mockLeaflet);
    expect(mockLeaflet.polygonGeoJSON).toBe(mockPolygonLayer);
  });

  test("moveend eviction removes bbox nodes from flatNodes", async () => {
    mockSelf.hasMoreData = true;
    mockLeaflet.getZoom.mockReturnValue(5);

    renderInstance.mapRender(mockSelf.data, mockSelf);
    mockSelf.data = {nodes: [], links: []};

    await capturedEvents.moveend();

    expect(mockSelf.data.flatNodes).toHaveProperty("B");
    expect(mockSelf.data.flatNodes).toHaveProperty("C");

    mockLeaflet.getZoom.mockReturnValue(2);
    await capturedEvents.moveend();

    expect(mockSelf.data.nodes.map((node) => node.id)).toEqual([
      "gjn_polygon_0",
    ]);
    expect(mockSelf.data.flatNodes).not.toHaveProperty("B");
    expect(mockSelf.data.flatNodes).not.toHaveProperty("C");
  });

  test("moveend handler fetches bbox data and updates chart", async () => {
    mockSelf.hasMoreData = true;
    // Pretend we are zoomed in enough to trigger bbox fetch
    mockLeaflet.getZoom.mockReturnValue(5);

    renderInstance.mapRender(mockSelf.data, mockSelf);

    // Ensure self.data exists for bbox merge logic
    mockSelf.data = {nodes: [], links: []};

    // Initial render calls setOption twice: once via echartsSetOption, once via updateLabelVisibility.
    expect(mockSelf.echarts.setOption).toHaveBeenCalledTimes(2);

    // Invoke the captured moveend callback
    await capturedEvents.moveend();

    expect(mockSelf.utils.getBBoxData).toHaveBeenCalled();
    // After data merge, echarts.setOption should be invoked once more for the update
    // Total: 2 (initial render) + 1 (moveend update) = 3
    expect(mockSelf.echarts.setOption).toHaveBeenCalledTimes(3);
    // Both fetched link endpoints should be present in the rebuilt cache.
    expect(mockSelf.data.flatNodes.B.properties.location).toEqual({
      lat: 10,
      lng: 20,
    });
    expect(mockSelf.data.flatNodes.C.properties.location).toEqual({
      lat: 30,
      lng: 40,
    });

    // The B-C link should reach map option generation with both endpoints cached.
    const [updatedData] =
      mockSelf.utils.generateMapOption.mock.calls.slice(-1)[0];
    expect(updatedData.links).toContainEqual({source: "B", target: "C"});
    expect(updatedData.flatNodes).toHaveProperty("B");
    expect(updatedData.flatNodes).toHaveProperty("C");
  });
});

describe("graph label visibility and fallbacks", () => {
  test("generateGraphOption sets series id and uses name/label/id fallback", () => {
    const render = new NetJSONGraphRender();
    const mockSelf = {
      config: {
        graphConfig: {
          series: {layout: "force", label: {show: true}},
          baseOptions: {},
        },
        // no threshold here: formatter not injected
      },
      utils: {
        getNodeStyle: jest.fn(() => ({
          nodeStyleConfig: {},
          nodeSizeConfig: 10,
          nodeEmphasisConfig: {nodeStyle: {}, nodeSize: 12},
        })),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        parseUrlFragments: jest.fn(),
        setupHashChangeHandler: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
      echarts: {
        getOption: jest.fn(() => ({series: [{id: "network-graph", zoom: 1}]})),
      },
    };

    const option = render.generateGraphOption(
      {
        nodes: [{id: "n1", label: "L"}, {id: "n2", name: "N"}, {id: "n3"}],
        links: [],
      },
      mockSelf,
    );

    expect(option.series[0].id).toBe("network-graph");
    const names = option.series[0].nodes.map((n) => n.name);
    expect(names).toEqual(["L", "N", "n3"]);
  });

  test("generateGraphOption leaves out the nodes which stand for polygons", () => {
    const render = new NetJSONGraphRender();
    const mockSelf = {
      config: {graphConfig: {series: {layout: "force"}, baseOptions: {}}},
      utils: {
        getNodeStyle: jest.fn(() => ({
          nodeStyleConfig: {},
          nodeSizeConfig: 10,
          nodeEmphasisConfig: {nodeStyle: {}, nodeSize: 12},
        })),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
      },
    };
    const option = render.generateGraphOption(
      {
        nodes: [
          {id: "point", properties: {_featureType: "Point"}},
          {id: "area", properties: {_featureType: "Polygon"}},
          {id: "plain"},
        ],
        links: [],
      },
      mockSelf,
    );
    expect(option.series[0].nodes.map((n) => n.id)).toEqual(["point", "plain"]);
  });

  test("label formatter hides below threshold and shows above", () => {
    const render = new NetJSONGraphRender();
    const mockSelf = {
      config: {
        graphConfig: {
          series: {layout: "force", label: {show: true}},
          baseOptions: {},
        },
        showGraphLabelsAtZoom: 2,
      },
      utils: {
        getNodeStyle: jest.fn(() => ({
          nodeStyleConfig: {},
          nodeSizeConfig: 10,
          nodeEmphasisConfig: {nodeStyle: {}, nodeSize: 12},
        })),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        parseUrlFragments: jest.fn(),
        setupHashChangeHandler: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
      echarts: {
        getOption: jest
          .fn()
          .mockReturnValueOnce({series: [{id: "network-graph", zoom: 1}]})
          .mockReturnValue({series: [{id: "network-graph", zoom: 3}]}),
      },
    };

    const option = render.generateGraphOption(
      {nodes: [{id: "1", name: "Node1"}], links: []},
      mockSelf,
    );
    const fmt = option.series[0].label.formatter;
    expect(typeof fmt).toBe("function");
    // First call with zoom 1 -> hidden
    expect(fmt({data: {name: "Node1"}})).toBe("");
    // Subsequent call with zoom 3 -> visible
    expect(fmt({data: {name: "Node1"}})).toBe("Node1");
  });

  test("graphRender registers roam handler (conditional) that triggers resize on zoom", () => {
    const render = new NetJSONGraphRender();
    const handlers = {};
    let zoom = 0.5;
    const mockSelf = {
      el: document.createElement("div"),
      utils: {
        generateGraphOption: jest.fn(() => ({series: []})),
        echartsSetOption: jest.fn(),
        parseUrlFragments: jest.fn(),
        setupHashChangeHandler: jest.fn(),
        _propagateGraphZoom: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
      echarts: {
        on: jest.fn((evt, cb) => {
          handlers[evt] = cb;
        }),
        resize: jest.fn(),
        getOption: jest.fn(() => ({series: [{id: "network-graph", zoom}]})),
      },
      event: {emit: jest.fn()},
      config: {showGraphLabelsAtZoom: 1},
    };

    render.graphRender({nodes: [], links: []}, mockSelf);
    expect(typeof handlers.graphRoam).toBe("function");
    // cross threshold upwards
    zoom = 1.2;
    handlers.graphRoam({zoom});
    expect(mockSelf.echarts.resize).toHaveBeenCalled();
  });
});

describe("highlight emphasis option generation", () => {
  test("generateGraphOption keeps shared emphasis on the graph series", () => {
    const render = new NetJSONGraphRender();
    const mockSelf = {
      config: {
        graphConfig: {
          series: {
            layout: "force",
            label: {},
            emphasis: {
              focus: "none",
              itemStyle: {
                borderWidth: 12,
                borderOpacity: 0.25,
              },
              lineStyle: {
                width: 8,
              },
            },
          },
          baseOptions: {},
        },
        nodeCategories: [],
        linkCategories: [],
        showGraphLabelsAtZoom: null,
      },
      echarts: {getOption: jest.fn(() => ({series: []}))},
      utils: {
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        getNodeStyle: jest.fn(() => ({
          nodeStyleConfig: {color: "#ffebc4"},
          nodeSizeConfig: 15,
          nodeEmphasisConfig: {},
        })),
        getLinkStyle: jest.fn(() => ({
          linkStyleConfig: {},
          linkEmphasisConfig: {},
        })),
      },
    };

    const option = render.generateGraphOption(
      {
        nodes: [{id: "a"}, {id: "b"}],
        links: [{source: "a", target: "b"}],
      },
      mockSelf,
    );

    expect(option.series[0].emphasis.itemStyle).toMatchObject({
      borderWidth: 12,
      borderOpacity: 0.25,
    });
    expect(option.series[0].emphasis.lineStyle).toMatchObject({
      width: 8,
    });
    expect(option.series[0].nodes[0].emphasis.itemStyle).toMatchObject({
      borderColor: "rgba(255, 235, 196, 0.25)",
      borderWidth: 12,
    });
    expect(option.series[0].nodes[0].emphasis.itemStyle).not.toHaveProperty(
      "borderOpacity",
    );
    expect(option.series[0].links[0].emphasis).toBeUndefined();
  });

  test("generateMapOption keeps shared emphasis on map series", () => {
    const render = new NetJSONGraphRender();
    const mockSelf = {
      config: {
        mapOptions: {
          nodeConfig: {
            label: {},
            cursor: "crosshair",
            nodeStyle: {},
            nodeSize: 17,
            emphasis: {
              scale: false,
              itemStyle: {
                borderWidth: 2,
                borderOpacity: 0.5,
              },
            },
          },
          linkConfig: {
            emphasis: {
              focus: "none",
              lineStyle: {
                width: 8,
              },
            },
          },
          baseOptions: {},
          clusterConfig: {},
        },
        mapTileConfig: [{}],
        nodeCategories: [],
        linkCategories: [],
        showMapLabelsAtZoom: 13,
      },
      utils: {
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        getNodeStyle: jest.fn(() => ({
          nodeStyleConfig: {color: "#1566a9"},
          nodeSizeConfig: 17,
          nodeEmphasisConfig: {},
        })),
        getLinkStyle: jest.fn(() => ({
          linkStyleConfig: {},
          linkEmphasisConfig: {},
        })),
      },
    };

    const option = render.generateMapOption(
      {
        nodes: [
          {id: "a", properties: {location: {lng: 1, lat: 2}}},
          {id: "b", properties: {location: {lng: 3, lat: 4}}},
        ],
        links: [{source: "a", target: "b"}],
      },
      mockSelf,
    );

    expect(option.series[0].emphasis.itemStyle).toMatchObject({
      borderWidth: 2,
    });
    expect(option.series[0].cursor).toBe("crosshair");
    expect(option.series[1].emphasis.lineStyle).toMatchObject({
      width: 8,
    });
    expect(option.series[0].data[0].emphasis.itemStyle).toMatchObject({
      borderColor: "rgba(21, 102, 169, 0.5)",
      borderWidth: 2,
    });
    expect(option.series[1].data[0].emphasis).toBeUndefined();
  });
});

describe("map series ids and name fallbacks", () => {
  test("generateMapOption assigns stable ids and name fallback", () => {
    const render = new NetJSONGraphRender();
    const mockSelf = {
      config: {
        mapOptions: {
          nodeConfig: {type: "scatter", label: {}, emphasis: {}, nodeStyle: {}},
          linkConfig: {},
          baseOptions: {},
        },
        mapTileConfig: [{}],
        nodeCategories: [],
      },
      utils: {
        getNodeStyle: jest.fn(() => ({
          nodeEmphasisConfig: {nodeStyle: {}, nodeSize: 10},
          nodeSizeConfig: 10,
        })),
        getLinkStyle: jest.fn(() => ({
          linkStyleConfig: {},
          linkEmphasisConfig: {linkStyle: {}},
        })),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        parseUrlFragments: jest.fn(),
        setupHashChangeHandler: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
    };

    const option = render.generateMapOption(
      {
        nodes: [
          {id: "a", properties: {location: {lng: 1, lat: 2}}, label: "L"},
          {id: "b", properties: {location: {lng: 1, lat: 2}}, name: "N"},
          {id: "c", properties: {location: {lng: 1, lat: 2}}},
        ],
        links: [{source: "a", target: "b"}],
        flatNodes: {
          a: {properties: {location: {lng: 1, lat: 2}}},
          b: {properties: {location: {lng: 1, lat: 2}}},
        },
      },
      mockSelf,
    );
    expect(option.series[0].id).toBe("geo-map");
    expect(option.series[1].id).toBe("map-links");
    const names = option.series[0].data.map((d) => d.name);
    expect(names).toEqual(["L", "N", "c"]);
  });

  test("mapRender zoomend toggles labels using geo-map id", () => {
    const render = new NetJSONGraphRender();
    const leafletMap = {
      on: jest.fn((evt, cb) => {
        if (evt === "zoomend") {
          // call right away simulating a zoom end at zoom 5
          leafletMap.getZoom = jest.fn(() => 5);
          cb();
        }
      }),
      getMinZoom: jest.fn(() => 1),
      getMaxZoom: jest.fn(() => 6),
      getZoom: jest.fn(() => 1),
      getBounds: jest.fn(() => ({})),
    };
    const mockSelf = {
      el: document.createElement("div"),
      type: "geojson",
      data: {type: "FeatureCollection", features: []},
      config: {
        geoOptions: {},
        mapOptions: {},
        mapTileConfig: [{}],
        showMapLabelsAtZoom: 3,
        onClickElement: jest.fn(),
        prepareData: jest.fn(),
      },
      echarts: {
        setOption: jest.fn(),
        on: jest.fn(),
        _api: {
          getCoordinateSystems: jest.fn(() => [{getLeaflet: () => leafletMap}]),
        },
      },
      utils: {
        deepMergeObj: jest.fn((a, b) => ({...a, ...b})),
        isGeoJSON: jest.fn(() => true),
        geojsonToNetjson: jest.fn(() => ({nodes: [], links: []})),
        generateMapOption: jest.fn(() => ({series: []})),
        echartsSetOption: jest.fn(),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        parseUrlFragments: jest.fn(),
        setupHashChangeHandler: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
      event: {emit: jest.fn()},
    };

    render.mapRender(mockSelf.data, mockSelf);
    // After zoomend, we expect a setOption call targeting geo-map id
    const {calls} = mockSelf.echarts.setOption.mock;
    expect(calls.length).toBeGreaterThan(0);
    const [lastArg] = calls[calls.length - 1];
    expect(lastArg.series[0].id).toBe("geo-map");
  });
});

describe("mapRender label and tooltip interaction (emphasis behavior)", () => {
  let renderInstance;
  let mockSelf;
  let mockLeaflet;
  let capturedEvents = {};
  beforeEach(() => {
    capturedEvents = {}; // Reset events
    mockLeaflet = {
      on: jest.fn((event, handler) => {
        capturedEvents[event] = handler;
      }),
      getZoom: jest.fn(() => 15),
      getMinZoom: jest.fn(() => 1),
      getMaxZoom: jest.fn(() => 18),
      getBounds: jest.fn(() => ({})),
      getPane: jest.fn(() => undefined),
      createPane: jest.fn(() => ({style: {}})),
      _zoomAnimated: false,
    };
    mockSelf = {
      el: document.createElement("div"),
      type: "geojson",
      data: {type: "FeatureCollection", features: []},
      config: {
        geoOptions: {},
        mapOptions: {
          baseOptions: {
            media: [{option: {tooltip: {show: true}}}],
          },
          nodeConfig: {
            label: {show: true},
          },
        },
        mapTileConfig: [{}],
        showMapLabelsAtZoom: 13,
        onClickElement: jest.fn(),
        prepareData: jest.fn(),
      },
      leaflet: mockLeaflet,
      echarts: {
        getOption: jest.fn(() => ({
          tooltip: [{show: true}],
        })),
        setOption: jest.fn(),
        on: jest.fn(), // Needed for hover test
        _api: {
          getCoordinateSystems: jest.fn(() => [
            {getLeaflet: () => mockLeaflet},
          ]),
        },
      },
      utils: {
        deepMergeObj: jest.fn((a, b) => ({...a, ...b})),
        isGeoJSON: jest.fn(() => true),
        geojsonToNetjson: jest.fn(() => ({nodes: [], links: []})),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        // KEY FIX: Add silent: true to the mock return so the test passes
        generateMapOption: jest.fn(() => ({
          series: [{id: "geo-map", label: {show: true, silent: true}}],
        })),
        echartsSetOption: jest.fn((opt) => mockSelf.echarts.setOption(opt)), // Link to spy
        setupHashChangeHandler: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
      event: {emit: jest.fn()},
    };
    renderInstance = new NetJSONGraphRender();
  });

  test("labels are explicitly shown on initial render when zoom is above the threshold", () => {
    // zoom (15) >= threshold (13): labels should be set show:true on initial render
    // without waiting for a zoom event
    mockLeaflet.getZoom.mockReturnValue(15);
    mockSelf.echarts.setOption.mockClear();
    renderInstance.mapRender(mockSelf.data, mockSelf);

    // The post-render visibility block must produce a setOption call with show:true.
    // It is distinguishable from the echartsSetOption pass-through by the presence of
    // emphasis.label.show (which the mock's generateMapOption return value does not include).
    const visibilityCall = mockSelf.echarts.setOption.mock.calls.find(
      (call) => {
        const opt = call[0];
        return (
          opt.series &&
          opt.series.some(
            (s) =>
              s.id === "geo-map" &&
              s.label &&
              s.label.show === true &&
              s.emphasis &&
              s.emphasis.label &&
              s.emphasis.label.show === false,
          )
        );
      },
    );
    expect(visibilityCall).toBeDefined();
  });

  test("generateMapOption sets labels as silent to prevent tooltip hover conflicts", () => {
    const result = renderInstance.generateMapOption(
      {nodes: [], links: []},
      {
        config: {
          mapOptions: {nodeConfig: {label: {show: true}}, linkConfig: {}},
          mapTileConfig: [],
          showMapLabelsAtZoom: 13,
        },
      },
    );
    const series = result.series.find((s) => s.id === "geo-map");
    expect(series.label.silent).toBe(true);
  });

  test("zoomend keeps labels silent when zoom remains above threshold", () => {
    renderInstance.mapRender(mockSelf.data, mockSelf);
    const zoomHandler = capturedEvents.zoomend;
    mockLeaflet.getZoom.mockReturnValue(15);
    if (zoomHandler) {
      zoomHandler();
    }
    const lastCall = mockSelf.echarts.setOption.mock.calls.at(-1)[0];
    const series = lastCall.series.find((s) => s.id === "geo-map");
    // Ensure the update maintains the silent property
    expect(series.label.silent).toBe(true);
  });

  test("labels are completely disabled when showMapLabelsAtZoom is false", () => {
    // 1. Setup: Set showMapLabelsAtZoom to false to disable labels completely
    mockSelf.config.showMapLabelsAtZoom = false;
    mockLeaflet.getZoom.mockReturnValue(15); // High zoom level
    // Reset mocks to track calls
    mockSelf.echarts.setOption.mockClear();
    // Mock generateMapOption to return a series with label config
    mockSelf.utils.generateMapOption.mockReturnValue({
      series: [{id: "geo-map", label: {show: true, silent: true}}],
      leaflet: {tiles: [{}], mapOptions: {}},
    });
    // 2. Call mapRender
    renderInstance.mapRender(mockSelf.data, mockSelf);
    // 3. Verify labels are disabled via setOption call after mapRender
    // mapRender should call setOption to disable labels when showMapLabelsAtZoom is false
    const setOptionCalls = mockSelf.echarts.setOption.mock.calls;
    expect(setOptionCalls.length).toBeGreaterThan(0);
    // Find the call that disables labels (should have show: false)
    const disableLabelsCall = setOptionCalls.find((call) => {
      const option = call[0];
      return (
        option.series &&
        option.series.some(
          (s) => s.id === "geo-map" && s.label && s.label.show === false,
        )
      );
    });
    expect(disableLabelsCall).toBeDefined();
    const disabledSeries = disableLabelsCall[0].series.find(
      (s) => s.id === "geo-map",
    );
    expect(disabledSeries.label.show).toBe(false);
    expect(disabledSeries.emphasis.label.show).toBe(false);
    // 4. Verify labels remain disabled even at high zoom levels (zoomend handler)
    const zoomHandler = capturedEvents.zoomend;
    expect(zoomHandler).toBeDefined();
    mockLeaflet.getZoom.mockReturnValue(18); // Very high zoom
    const callsBeforeZoom = mockSelf.echarts.setOption.mock.calls.length;
    zoomHandler();
    // Verify setOption was called
    expect(mockSelf.echarts.setOption.mock.calls.length).toBeGreaterThan(
      callsBeforeZoom,
    );
    const zoomSetOptionCall = mockSelf.echarts.setOption.mock.calls.at(-1)[0];
    const zoomSeries = zoomSetOptionCall.series.find((s) => s.id === "geo-map");
    expect(zoomSeries.label.show).toBe(false);
    // 5. Verify labels remain disabled even at low zoom levels
    mockLeaflet.getZoom.mockReturnValue(5); // Low zoom
    zoomHandler();
    const lowZoomSetOptionCall =
      mockSelf.echarts.setOption.mock.calls.at(-1)[0];
    const lowZoomSeries = lowZoomSetOptionCall.series.find(
      (s) => s.id === "geo-map",
    );
    expect(lowZoomSeries.label.show).toBe(false);
  });

  test("labels are always shown when showMapLabelsAtZoom is 0", () => {
    // generateMapOption: 0 should not force show: false on the label
    const result = renderInstance.generateMapOption(
      {nodes: [], links: []},
      {
        config: {
          mapOptions: {nodeConfig: {label: {show: true}}, linkConfig: {}},
          mapTileConfig: [],
          showMapLabelsAtZoom: 0,
        },
      },
    );
    const series = result.series.find((s) => s.id === "geo-map");
    expect(series.label.show).not.toBe(false);

    // zoomend: labels should show at any zoom level when threshold is 0
    mockSelf.config.showMapLabelsAtZoom = 0;
    renderInstance.mapRender(mockSelf.data, mockSelf);
    const zoomHandler = capturedEvents.zoomend;
    expect(zoomHandler).toBeDefined();

    [1, 5, 10, 18].forEach((zoom) => {
      mockLeaflet.getZoom.mockReturnValue(zoom);
      mockSelf.echarts.setOption.mockClear();
      zoomHandler();
      const lastCall = mockSelf.echarts.setOption.mock.calls.at(-1)[0];
      const s = lastCall.series.find((x) => x.id === "geo-map");
      expect(s.label.show).toBe(true);
    });
  });
});

describe("mapRender clustering label visibility", () => {
  let renderInstance;
  let mockSelf;
  let mockLeaflet;
  let capturedEvents;

  beforeEach(() => {
    capturedEvents = {};
    mockLeaflet = {
      on: jest.fn((event, handler) => {
        capturedEvents[event] = handler;
      }),
      getZoom: jest.fn(() => 15),
      getMinZoom: jest.fn(() => 1),
      getMaxZoom: jest.fn(() => 18),
      getBounds: jest.fn(() => ({isValid: () => false})),
      fitBounds: jest.fn(),
      getPane: jest.fn(() => undefined),
      createPane: jest.fn(() => ({style: {}})),
      _zoomAnimated: false,
    };
    mockSelf = {
      el: document.createElement("div"),
      type: "geojson",
      data: {type: "FeatureCollection", features: []},
      config: {
        geoOptions: {},
        mapOptions: {
          baseOptions: {
            media: [{option: {tooltip: {show: true}}}],
          },
          nodeConfig: {label: {show: true}},
          linkConfig: {},
        },
        mapTileConfig: [{}],
        showMapLabelsAtZoom: 13,
        clustering: true,
        clusteringThreshold: 0,
        disableClusteringAtLevel: 18,
        clusterRadius: 80,
        onClickElement: jest.fn(),
        prepareData: jest.fn(),
      },
      leaflet: mockLeaflet,
      echarts: {
        getOption: jest.fn(() => ({
          tooltip: [{show: true}],
        })),
        setOption: jest.fn(),
        on: jest.fn(),
        _api: {
          getCoordinateSystems: jest.fn(() => [
            {getLeaflet: () => mockLeaflet},
          ]),
        },
      },
      utils: {
        deepMergeObj: jest.fn((a, b) => ({...a, ...b})),
        isGeoJSON: jest.fn(() => true),
        geojsonToNetjson: jest.fn(() => ({
          nodes: [{id: "n1", properties: {location: {lat: 10, lng: 20}}}],
          links: [],
        })),
        fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
        generateMapOption: jest.fn(() => ({
          series: [{id: "geo-map", label: {show: true, silent: true}}],
        })),
        echartsSetOption: jest.fn((opt) => mockSelf.echarts.setOption(opt)),
        makeCluster: jest.fn(() => ({
          clusters: [],
          nonClusterNodes: [
            {id: "n1", properties: {location: {lat: 10, lng: 20}}},
          ],
          nonClusterLinks: [],
        })),
        setupHashChangeHandler: jest.fn(),
        updateLabelVisibility: createUpdateLabelVisibilityMock(),
      },
      event: {emit: jest.fn()},
    };
    renderInstance = new NetJSONGraphRender();
  });

  // Helper: find the last setOption call that carries the updateLabelVisibility signature
  // (geo-map series with both label.show and emphasis.label.show defined).
  const lastVisibilityCall = (calls) => {
    const hit = [...calls]
      .reverse()
      .find(
        (c) =>
          c[0].series &&
          c[0].series.some(
            (s) =>
              s.id === "geo-map" &&
              s.label &&
              s.label.show !== undefined &&
              s.emphasis &&
              s.emphasis.label &&
              s.emphasis.label.show !== undefined,
          ),
      );
    return hit ? hit[0].series.find((s) => s.id === "geo-map") : undefined;
  };

  test("initial clustering setOption does not override label visibility", () => {
    // zoom (15) >= threshold (13): labels should be shown after mapRender completes.
    // The clustering setOption runs after updateLabelVisibility and currently overwrites
    // it — so the last geo-map label call lacks emphasis and show:true is not guaranteed.
    mockLeaflet.getZoom.mockReturnValue(15);
    renderInstance.mapRender(mockSelf.data, mockSelf);

    const series = lastVisibilityCall(mockSelf.echarts.setOption.mock.calls);
    expect(series).toBeDefined();
    expect(series.label.show).toBe(true);
    expect(series.emphasis.label.show).toBe(false);
  });

  test("clustering zoomend applies label visibility after updating clusters", () => {
    // capturedEvents.zoomend is the clustering handler (last registered).
    // It currently calls generateMapOption/setOption but not updateLabelVisibility.
    mockLeaflet.getZoom.mockReturnValue(15);
    renderInstance.mapRender(mockSelf.data, mockSelf);

    mockSelf.echarts.setOption.mockClear();
    mockLeaflet.getZoom.mockReturnValue(15);
    capturedEvents.zoomend();

    const series = lastVisibilityCall(mockSelf.echarts.setOption.mock.calls);
    expect(series).toBeDefined();
    expect(series.label.show).toBe(true);
    expect(series.emphasis.label.show).toBe(false);
  });
});

// Renders a GeoJSON map whose polygon layers can be shown and hidden.
// Like Leaflet, the mocked L.geoJSON calls onEachFeature for each layer.
const renderPolygonMap = ({
  zoom,
  nodes,
  features = [
    {
      type: "Feature",
      properties: {},
      geometry: {type: "Polygon", coordinates: []},
    },
  ],
  config = {},
  utils = {},
  leaflet: leafletOverrides = {},
  self: selfOverrides = {},
}) => {
  const capturedEvents = {};
  const shown = new Set();
  const layers = [];
  const clickHandlers = [];
  jest.spyOn(L, "geoJSON").mockImplementation((collection, options) => {
    collection.features.forEach((feature) => {
      const layer = {
        feature,
        on: jest.fn((event, handler) => {
          if (event === "click") {
            clickHandlers.push(handler);
          }
        }),
        bringToFront: jest.fn(),
      };
      layers.push(layer);
      shown.add(layer);
      options.onEachFeature(feature, layer);
    });
    return {
      addTo: jest.fn().mockReturnThis(),
      getBounds: jest.fn(() => ({isValid: () => false, extend: jest.fn()})),
      eachLayer: (callback) => layers.forEach(callback),
    };
  });
  const leaflet = {
    on: jest.fn((event, handler) => {
      capturedEvents[event] = handler;
    }),
    getZoom: jest.fn(() => zoom),
    getMinZoom: jest.fn(() => 1),
    getMaxZoom: jest.fn(() => 18),
    getPane: jest.fn(() => undefined),
    createPane: jest.fn(() => ({style: {}})),
    hasLayer: (layer) => shown.has(layer),
    addLayer: (layer) => shown.add(layer),
    removeLayer: (layer) => shown.delete(layer),
    ...leafletOverrides,
  };
  const self = {
    el: document.createElement("div"),
    type: "geojson",
    config: {
      geoOptions: {},
      mapOptions: {},
      mapTileConfig: [{}],
      onClickElement: jest.fn(),
      ...config,
    },
    echarts: {
      setOption: jest.fn(),
      on: jest.fn(),
      _api: {
        getCoordinateSystems: jest.fn(() => [{getLeaflet: () => leaflet}]),
      },
    },
    utils: {
      deepMergeObj: jest.fn((a, b) => ({...a, ...b})),
      isGeoJSON: jest.fn(() => true),
      geojsonToNetjson: jest.fn(() => ({nodes, links: []})),
      fastDeepCopy: jest.fn((obj) => JSON.parse(JSON.stringify(obj))),
      generateMapOption: jest.fn(() => ({series: []})),
      echartsSetOption: jest.fn(),
      setupHashChangeHandler: jest.fn(),
      updateLabelVisibility: jest.fn(),
      ...utils,
    },
    event: {emit: jest.fn()},
    ...selfOverrides,
  };
  new NetJSONGraphRender().mapRender(
    {type: "FeatureCollection", features},
    self,
  );
  return {self, leaflet, layers, shown, capturedEvents, clickHandlers};
};

describe("mapRender hides clustered polygons", () => {
  const clustering = {
    clustering: true,
    clusteringThreshold: 0,
    disableClusteringAtLevel: 8,
  };
  const area = {
    id: "area",
    properties: {
      location: {lat: 1, lng: 1},
      _featureType: "Polygon",
      _featureIndex: 0,
    },
  };
  const point = {id: "point", properties: {location: {lat: 1, lng: 1}}};

  afterEach(() => {
    L.geoJSON.mockRestore();
  });

  test("polygons follow the clusters across zoom levels", () => {
    const makeCluster = jest.fn(() => ({
      clusters: [{cluster: true, childNodes: [area, point]}],
      nonClusterNodes: [],
      nonClusterLinks: [],
    }));
    const {leaflet, layers, shown, capturedEvents} = renderPolygonMap({
      zoom: 5,
      nodes: [area, point],
      config: clustering,
      utils: {makeCluster},
    });
    expect(layers).toHaveLength(1);
    expect(shown.size).toBe(0);

    leaflet.getZoom.mockReturnValue(9);
    capturedEvents.zoomend();
    expect(shown.has(layers[0])).toBe(true);

    leaflet.getZoom.mockReturnValue(5);
    capturedEvents.zoomend();
    expect(shown.size).toBe(0);

    makeCluster.mockReturnValue({
      clusters: [],
      nonClusterNodes: [area, point],
      nonClusterLinks: [],
    });
    capturedEvents.zoomend();
    expect(shown.has(layers[0])).toBe(true);
  });

  test("polygons stay visible when viewport data is removed", async () => {
    const fetched = {id: "fetched", properties: {location: {lat: 1, lng: 1}}};
    const makeCluster = jest.fn(() => ({
      clusters: [],
      nonClusterNodes: [area],
      nonClusterLinks: [],
    }));
    const {self, leaflet, layers, shown, capturedEvents} = renderPolygonMap({
      zoom: 9,
      nodes: [area],
      config: {...clustering, loadMoreAtZoomLevel: 9, prepareData: jest.fn()},
      utils: {
        makeCluster,
        getBBoxData: jest.fn(() =>
          Promise.resolve({nodes: [fetched], links: []}),
        ),
      },
      leaflet: {getBounds: jest.fn(() => ({}))},
      self: {
        hasMoreData: true,
        JSONParam: ["https://example.org/geojson/"],
        data: {nodes: [area], links: []},
      },
    });

    // Zoom in: the nodes of the viewport are fetched
    capturedEvents.zoomend();
    await capturedEvents.moveend();
    expect(self.bboxData.nodes).toEqual([fetched]);
    expect(shown.has(layers[0])).toBe(true);

    // Zoom out: the polygon joins a cluster, then the fetched nodes are removed
    leaflet.getZoom.mockReturnValue(7);
    makeCluster.mockReturnValue({
      clusters: [{cluster: true, childNodes: [area, fetched]}],
      nonClusterNodes: [],
      nonClusterLinks: [],
    });
    capturedEvents.zoomend();
    expect(shown.has(layers[0])).toBe(false);
    await capturedEvents.moveend();
    expect(self.bboxData.nodes).toEqual([]);
    expect(shown.has(layers[0])).toBe(true);
  });

  test("polygons stay visible when the map opens at disableClusteringAtLevel", () => {
    const generateMapOption = jest.fn(() => ({series: []}));
    const {leaflet, layers, shown, capturedEvents} = renderPolygonMap({
      zoom: 8,
      nodes: [area, point],
      config: clustering,
      utils: {
        generateMapOption,
        makeCluster: jest.fn(() => ({
          clusters: [{cluster: true, childNodes: [area, point]}],
          nonClusterNodes: [],
          nonClusterLinks: [],
        })),
      },
    });
    const drawnClusters = () => generateMapOption.mock.calls.at(-1)[2] || [];
    expect(drawnClusters()).toEqual([]);
    expect(shown.has(layers[0])).toBe(true);

    leaflet.getZoom.mockReturnValue(7);
    capturedEvents.zoomend();
    expect(drawnClusters()).toHaveLength(1);
    expect(shown.has(layers[0])).toBe(false);

    leaflet.getZoom.mockReturnValue(8);
    capturedEvents.zoomend();
    expect(drawnClusters()).toEqual([]);
    expect(shown.has(layers[0])).toBe(true);
  });
});

describe("Polygon clicks are forwarded to ECharts", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const setUp = (geoOptions = {}) => {
    const node = {
      id: "area",
      label: "area",
      location: {lat: 2, lng: 2},
      properties: {
        name: "area",
        _featureType: "Polygon",
        _featureIndex: 1,
        location: {lat: 2, lng: 2},
      },
    };
    const point = {id: "point", properties: {location: {lat: 5, lng: 5}}};
    const {self, clickHandlers} = renderPolygonMap({
      zoom: 5,
      nodes: [point, node],
      features: [
        {type: "Feature", id: "point", geometry: {type: "Point"}},
        {
          type: "Feature",
          id: "area",
          properties: {name: "area"},
          geometry: {type: "Polygon", coordinates: []},
        },
      ],
      config: {geoOptions},
      utils: {clearHighlight: jest.fn()},
      self: {
        data: {nodes: [point, node], links: []},
        echartsClickHandler: jest.fn(),
      },
    });
    return {self, node, clickHandlers};
  };

  test("clicking a polygon triggers the click handler with its node", () => {
    const {self, node, clickHandlers} = setUp();
    const originalEvent = {ctrlKey: false};
    clickHandlers[0]({latlng: {lat: 3, lng: 1}, originalEvent});
    expect(self.echartsClickHandler).toHaveBeenCalledTimes(1);
    const [params] = self.echartsClickHandler.mock.calls[0];
    expect(params.seriesType).toBe("scatter");
    expect(params.componentSubType).toBe("scatter");
    expect(params.event).toBe(originalEvent);
    expect(params.data.node.id).toBe("area");
    expect(params.data.node.label).toBe("area");
    // The popup is anchored at the clicked position, the node keeps its own.
    expect(params.data.node.location).toEqual({lat: 3, lng: 1});
    expect(params.data.node.properties.location).toEqual({lat: 3, lng: 1});
    expect(node.location).toEqual({lat: 2, lng: 2});
    expect(node.properties.location).toEqual({lat: 2, lng: 2});
    expect(self.utils.clearHighlight).toHaveBeenCalledTimes(1);
  });

  test("a custom geoOptions.onEachFeature replaces the default click handling", () => {
    const onEachFeature = jest.fn();
    const {clickHandlers} = setUp({onEachFeature});
    expect(onEachFeature).toHaveBeenCalledTimes(1);
    expect(clickHandlers).toHaveLength(0);
  });

  test("polygon hover uses the same ECharts label and tooltip as points", () => {
    const {self} = setUp();
    self.polygonDataIndices = new Map([["area", 1]]);
    self.echarts.dispatchAction = jest.fn();
    const layer = L.geoJSON.mock.calls[0][1];
    const handlers = {};
    layer.onEachFeature(self.originalGeoJSON.features[1], {
      on: (event, handler) => {
        handlers[event] = handler;
      },
    });
    expect(handlers.mouseover).toBeInstanceOf(Function);
    handlers.mouseover();
    expect(
      self.echarts.dispatchAction.mock.calls.map(([action]) => action),
    ).toEqual([
      {type: "highlight", seriesIndex: 0, dataIndex: 1},
      {type: "showTip", seriesIndex: 0, dataIndex: 1},
    ]);
    handlers.mouseout();
    expect(self.echarts.dispatchAction).toHaveBeenLastCalledWith({
      type: "hideTip",
    });
    expect(self.echarts.dispatchAction).toHaveBeenCalledWith({
      type: "downplay",
      seriesIndex: 0,
      dataIndex: 1,
    });
    self.polygonDataIndices.clear();
    self.echarts.dispatchAction.mockClear();
    handlers.mouseover();
    expect(self.echarts.dispatchAction).not.toHaveBeenCalled();
  });

  test("polygon label anchors have no visible marker and allow zero coordinates", () => {
    const render = new NetJSONGraphRender();
    const self = new NetJSONGraphCore({nodes: [], links: []});
    const area = {
      id: "polygon_area",
      label: "Area",
      properties: {_featureType: "Polygon", location: {lng: 0, lat: 0}},
    };
    const option = render.generateMapOption({nodes: [area], links: []}, self);
    expect(option.series[0].data).toEqual([
      expect.objectContaining({node: area, name: "Area", symbolSize: 0}),
    ]);
    expect(self.polygonDataIndices.get(area.id)).toBe(0);
    render.generateMapOption({nodes: [], links: []}, self);
    expect(self.polygonDataIndices.has(area.id)).toBe(false);
  });

  test("appending map data preserves polygon hover indices", () => {
    const render = new NetJSONGraphRender();
    const self = new NetJSONGraphCore({nodes: [], links: []});
    const polygon = (id) => ({
      id,
      properties: {_featureType: "Polygon", location: {lng: 1, lat: 1}},
    });
    const first = polygon("first");
    const second = polygon("second");
    render.generateMapOption({nodes: [first], links: []}, self);
    self.config.render = self.utils.mapRender;
    self.echarts = {
      appendData: jest.fn(),
      getModel: () => ({
        getSeriesByIndex: () => ({getData: () => ({count: () => 3})}),
      }),
    };
    self.utils.clearHighlight = jest.fn();
    self.utils.generateMapOption = render.generateMapOption.bind(render);
    self.utils.mergeData = jest.fn();
    self.config.afterUpdate = jest.fn();
    render.appendData({nodes: [second], links: []}, self);
    expect([...self.polygonDataIndices]).toEqual([
      ["first", 0],
      ["second", 3],
    ]);
  });
});

describe("Test nodePopup on node and link click", () => {
  test("nodePopup config with loadNodePopup method exists", () => {
    const nodePopupTestData = {
      nodes: [
        {
          id: "node-1",
          location: {lat: 10, lng: 20},
        },
      ],
      links: [],
    };
    const container = document.createElement("div");
    container.setAttribute("id", "map");
    document.body.appendChild(container);
    const popupGraph = new NetJSONGraphCore(nodePopupTestData);
    popupGraph.event = popupGraph.utils.createEvent();
    popupGraph.setConfig({
      el: container,
      mapOptions: {
        nodePopup: {
          show: true,
          content: null,
          config: {
            autoPan: true,
          },
        },
      },
      onClickElement: jest.fn(),
    });
    popupGraph.setUtils();
    popupGraph.gui = new NetJSONGraphGUI(popupGraph);
    expect(popupGraph.config.mapOptions.nodePopup).toBeDefined();
    expect(popupGraph.config.mapOptions.nodePopup.show).toBe(true);
    expect(popupGraph.config.mapOptions.nodePopup.config.autoPan).toBe(true);
    expect(popupGraph.gui).toBeDefined();
    expect(popupGraph.gui.loadNodePopup).toBeInstanceOf(Function);
    document.body.removeChild(container);
  });

  test("nodePopup disabled in config", () => {
    const nodePopupTestData2 = {
      nodes: [
        {
          id: "node-1",
          location: {lat: 10, lng: 20},
        },
      ],
      links: [],
    };
    const container = document.createElement("div");
    container.setAttribute("id", "map-2");
    document.body.appendChild(container);
    const disabledPopupGraph = new NetJSONGraphCore(nodePopupTestData2);
    disabledPopupGraph.event = disabledPopupGraph.utils.createEvent();
    disabledPopupGraph.setConfig({
      el: container,
      mapOptions: {
        nodePopup: {
          show: false,
        },
      },
    });
    disabledPopupGraph.setUtils();
    expect(disabledPopupGraph.config.mapOptions.nodePopup.show).toBe(false);
    document.body.removeChild(container);
  });

  test("createDefaultPopupContent creates valid HTML", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const defaultPopupGraph = new NetJSONGraphCore({
      type: "NetworkGraph",
      nodes: [],
      links: [],
    });
    defaultPopupGraph.event = defaultPopupGraph.utils.createEvent();
    defaultPopupGraph.gui = new NetJSONGraphGUI(defaultPopupGraph);
    const node = {
      id: "test-node",
      name: "Test Node",
      label: "Node Label",
      location: {
        lat: 45.123456,
        lng: -87.654321,
      },
    };
    const popupContent = defaultPopupGraph.gui.createDefaultPopupContent(node);
    expect(popupContent).toBeInstanceOf(HTMLElement);
    expect(popupContent.classList.contains("default-popup")).toBe(true);
    expect(popupContent.innerHTML).toContain("test-node");
    expect(popupContent.innerHTML).toContain("Test Node");
    expect(popupContent.innerHTML).toContain("Node Label");
    expect(popupContent.innerHTML).toContain("45.12345600");
    expect(popupContent.innerHTML).toContain("-87.65432100");
    document.body.removeChild(container);
  });

  test("nodePopup configuration includes custom popup content handler", () => {
    const nodePopupTestData3 = {
      nodes: [{id: "node-1", location: {lat: 10, lng: 20}}],
      links: [],
    };
    const customContentHandler = jest.fn();
    const onOpenHandler = jest.fn();
    const container = document.createElement("div");
    container.setAttribute("id", "map-3");
    document.body.appendChild(container);
    const customPopupGraph = new NetJSONGraphCore(nodePopupTestData3);
    customPopupGraph.event = customPopupGraph.utils.createEvent();
    customPopupGraph.setConfig({
      el: container,
      mapOptions: {
        nodePopup: {
          show: true,
          content: customContentHandler,
          config: {
            autoPan: false,
            offset: [10, 20],
          },
          onOpen: onOpenHandler,
        },
      },
    });
    customPopupGraph.setUtils();
    expect(customPopupGraph.config.mapOptions.nodePopup.content).toBe(
      customContentHandler,
    );
    expect(customPopupGraph.config.mapOptions.nodePopup.onOpen).toBe(
      onOpenHandler,
    );
    expect(customPopupGraph.config.mapOptions.nodePopup.config.autoPan).toBe(
      false,
    );
    expect(customPopupGraph.config.mapOptions.nodePopup.config.offset).toEqual([
      10, 20,
    ]);
    document.body.removeChild(container);
  });
});

describe("addPolygonOverlays with maxPointsFetched", () => {
  test("polygons dropped by maxPointsFetched are not drawn", async () => {
    const area = (id, west) => ({
      type: "Feature",
      id,
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [west, 0],
            [west + 1, 0],
            [west + 1, 1],
            [west, 1],
            [west, 0],
          ],
        ],
      },
    });
    const drawn = [];
    const geoJSONSpy = jest
      .spyOn(L, "geoJSON")
      .mockImplementation((collection) => {
        drawn.push(...collection.features.map((feature) => feature.id));
        return {addTo: jest.fn().mockReturnThis()};
      });
    const map = new NetJSONGraphCore({
      type: "FeatureCollection",
      features: [area("area-1", 0), area("area-2", 1), area("area-3", 2)],
    });
    map.event = map.utils.createEvent();
    map.leaflet = {
      getPane: jest.fn(),
      createPane: jest.fn(() => ({style: {}})),
    };
    await new Promise((resolve) => {
      map.setConfig({
        maxPointsFetched: 2,
        onRender: jest.fn(),
        onUpdate: jest.fn(),
        onReady: jest.fn(),
        onLoad: jest.fn(),
        render: (data, self) => {
          addPolygonOverlays(self, data.nodes);
          resolve();
        },
      });
      map.setUtils();
      map.render();
    });
    geoJSONSpy.mockRestore();
    const ids = map.data.nodes.map((node) => node.id);
    expect(ids).toHaveLength(2);
    expect(drawn.map((id) => `polygon_${id}`)).toEqual(ids);
    ids.forEach((id) => expect(map.nodeLinkIndex[id]).toBeDefined());
  });

  test("Worker preserves endpoint ID 0 and distinct pairs through JSONDataUpdate", async () => {
    const OriginalWorker = window.Worker;
    class MockBundledWorker {
      constructor() {
        this.onmessage = null;
        this.listeners = {message: []};
      }

      addEventListener(type, listener) {
        if (!this.listeners[type]) {
          this.listeners[type] = [];
        }
        this.listeners[type].push(listener);
        if (type === "message") {
          const payload = JSON.parse(JSON.stringify(this.receivedData));
          const processed = dealJSONData(payload);
          listener({data: processed});
        }
      }

      removeEventListener(type, listener) {
        if (!this.listeners[type]) {
          return;
        }
        this.listeners[type] = this.listeners[type].filter(
          (fn) => fn !== listener,
        );
      }

      postMessage(msg) {
        this.receivedData = JSON.parse(JSON.stringify(msg));
      }

      terminate() {}
    }
    window.Worker = MockBundledWorker;
    try {
      const workerGraph = new NetJSONGraphCore({
        nodes: [{id: "init"}],
        links: [],
      });
      workerGraph.setConfig({
        onUpdate: jest.fn(),
        dealDataByWorker: true,
        render: jest.fn(),
        afterUpdate: jest.fn(),
        onLoad: jest.fn(),
        onReady: jest.fn(),
        onRender: jest.fn(),
      });
      workerGraph.setUtils();
      workerGraph.utils.updateMetadata = jest.fn();
      workerGraph.utils.render = jest.fn();
      workerGraph.utils.addData = NetJSONGraphRender.prototype.addData;
      workerGraph.utils.mergeData = NetJSONGraphRender.prototype.mergeData;
      workerGraph.data = {nodes: [{id: "init"}], links: []};
      workerGraph.nodeLinkIndex = {init: workerGraph.data.nodes[0]};

      await workerGraph.utils.JSONDataUpdate.call(
        workerGraph,
        {
          type: "NetworkGraph",
          nodes: [
            {id: 0},
            {id: "other"},
            {id: "1"},
            {id: "23"},
            {id: "12"},
            {id: "3"},
          ],
          links: [
            {source: 0, target: "other"},
            {source: 0, target: 0},
            {source: "1", target: "23"},
            {source: "12", target: "3"},
          ],
        },
        true,
      );
      expect(workerGraph.data.links).toEqual([
        {source: 0, target: "other"},
        {source: "1", target: "23"},
        {source: "12", target: "3"},
      ]);

      await workerGraph.utils.JSONDataUpdate.call(
        workerGraph,
        {
          type: "NetworkGraph",
          nodes: [{id: "extra"}],
          links: [{source: 0, target: "extra"}],
        },
        false,
      );
      expect(workerGraph.data.links).toEqual(
        expect.arrayContaining([
          {source: 0, target: "other"},
          {source: 0, target: "extra"},
        ]),
      );
    } finally {
      window.Worker = OriginalWorker;
    }
  });

  test("mergeData preserves existing flatNodes entries during graph-mode appends", () => {
    const mergeGraph = new NetJSONGraphCore({
      nodes: [{id: "A"}, {id: "B"}],
      links: [{source: "A", target: "B"}],
    });
    mergeGraph.setUtils();
    mergeGraph.data = {
      nodes: [{id: "A"}, {id: "B"}],
      links: [{source: "A", target: "B"}],
      flatNodes: {
        A: {id: "A", properties: {location: {lat: 1, lng: 2}}},
        B: {id: "B", properties: {location: {lat: 3, lng: 4}}},
      },
    };
    mergeGraph.utils.mergeData = NetJSONGraphRender.prototype.mergeData;
    mergeGraph.utils.mergeData(
      {
        nodes: [{id: "C"}, {id: "D"}],
        links: [{source: "C", target: "D"}],
        flatNodes: {
          C: {id: "C", properties: {location: {lat: 5, lng: 6}}},
          D: {id: "D", properties: {location: {lat: 7, lng: 8}}},
        },
      },
      mergeGraph,
    );
    expect(Object.keys(mergeGraph.data.flatNodes)).toEqual([
      "C",
      "D",
      "A",
      "B",
    ]);
  });
});
test("mergeData adds newly accepted located nodes to existing flatNodes", () => {
  const mergeGraph = new NetJSONGraphCore({
    nodes: [{id: "A"}, {id: "B"}],
    links: [{source: "A", target: "B"}],
  });
  mergeGraph.setUtils();

  const existingA = {
    id: "A",
    properties: {location: {lat: 1, lng: 2}},
  };

  mergeGraph.data = {
    nodes: [{id: "A"}, {id: "B"}],
    links: [{source: "A", target: "B"}],
    flatNodes: {A: existingA},
  };

  mergeGraph.utils.mergeData = NetJSONGraphRender.prototype.mergeData;

  const nodeC = {
    id: "C",
    properties: {location: {lat: 5, lng: 6}},
  };
  const nodeD = {
    id: "D",
    properties: {location: {lat: 7, lng: 8}},
  };

  mergeGraph.utils.mergeData(
    {
      nodes: [nodeC, nodeD],
      links: [{source: "C", target: "D"}],
    },
    mergeGraph,
  );

  expect(mergeGraph.data.flatNodes.A).toBe(existingA);
  expect(mergeGraph.data.flatNodes.C).toEqual(nodeC);
  expect(mergeGraph.data.flatNodes.D).toEqual(nodeD);
  expect(mergeGraph.data.flatNodes.B).toBeUndefined();
});
