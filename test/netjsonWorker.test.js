const {operations, dealJSONData} = require("../src/js/netjsonWorker");

const {addFlatNodes, arrayDeduplication, changeInterfaceID, addNodeLinks} = operations;

const addFlatNodesJSONData = new Map([
  [
    // key
    [
      // nodes
      [
        {
          id: "172.31.0.5",
          local_addresses: ["172.31.0.2"],
        },
        {
          id: "172.31.1.100",
        },
        {
          id: "172.31.2.100",
          local_addresses: ["172.31.2.1", "172.31.2.2"],
        },
      ],
    ],
    // value
    {
      flatNodes: {
        "172.31.0.5": {
          id: "172.31.0.5",
          local_addresses: ["172.31.0.2"],
        },
        "172.31.1.100": {
          id: "172.31.1.100",
        },
        "172.31.2.100": {
          id: "172.31.2.100",
          local_addresses: ["172.31.2.1", "172.31.2.2"],
        },
      },
      nodeInterfaces: {
        "172.31.0.2": {
          id: "172.31.0.5",
          local_addresses: ["172.31.0.2"],
        },
        "172.31.2.1": {
          id: "172.31.2.100",
          local_addresses: ["172.31.2.1", "172.31.2.2"],
        },
        "172.31.2.2": {
          id: "172.31.2.100",
          local_addresses: ["172.31.2.1", "172.31.2.2"],
        },
      },
    },
  ],
]);
const arrayDeduplicationJSONData = new Map([
  [
    // key
    [
      // nodes
      [
        {
          id: "172.31.0.5",
          local_addresses: ["172.31.0.2"],
        },
        {
          id: "172.31.0.5",
        },
        {
          id: "172.31.1.100",
        },
        {
          cid: "172.31.1.30",
        },
        {
          id: "172.31.2.100",
          local_addresses: ["172.31.2.1", "172.31.2.2"],
        },
      ],
      // second param
      ["id"],
    ],
    // value
    [
      {
        id: "172.31.0.5",
      },
      {
        id: "172.31.1.100",
      },
      {
        id: "172.31.2.100",
        local_addresses: ["172.31.2.1", "172.31.2.2"],
      },
    ],
  ],
  [
    // key
    [
      // links
      [
        {
          source: "172.31.2.1",
          target: "172.31.2.2",
          cost: 1,
        },
        {
          source: "172.31.2.1",
          target: "172.31.0.1",
          cost: 1,
          cost_text: "1.000",
        },
        {
          source: "172.31.1.100",
          target: "172.31.0.1",
          cost: 1,
          cost_text: "1.000",
        },
        {
          source: "172.31.0.1",
          target: "172.31.1.100",
          cost: 1,
          cost_text: "1.000",
        },
        {
          source: "172.31.2.2",
          target: "172.31.2.1",
          cost: 1,
          cost_text: "1.000",
        },
        {
          source: "172.31.2.2",
          cost: 1,
          cost_text: "1.000",
        },
        {
          target: "172.31.2.2",
        },
      ],
      // second param
      ["source", "target"],
      // third param
      false,
    ],
    // value
    [
      {
        source: "172.31.2.1",
        target: "172.31.0.1",
        cost: 1,
        cost_text: "1.000",
      },
      {
        source: "172.31.0.1",
        target: "172.31.1.100",
        cost: 1,
        cost_text: "1.000",
      },
      {
        source: "172.31.2.2",
        target: "172.31.2.1",
        cost: 1,
        cost_text: "1.000",
      },
    ],
  ],
  [[[{}]], [{}]],
]);
const changeInterfaceIDJSONData = new Map([
  [
    [
      {
        nodeInterfaces: {
          "172.31.0.2": {
            id: "172.31.0.5",
            local_addresses: ["172.31.0.2"],
          },
          "172.31.2.1": {
            id: "172.31.2.100",
            local_addresses: ["172.31.2.1", "172.31.2.2"],
          },
          "172.31.2.2": {
            id: "172.31.2.100",
            local_addresses: ["172.31.2.1", "172.31.2.2"],
          },
        },
        links: [
          {
            source: "172.31.2.1",
            target: "172.31.0.1",
            cost: 1,
            cost_text: "1.000",
          },
          {
            source: "172.31.0.1",
            target: "172.31.1.100",
            cost: 1,
            cost_text: "1.000",
          },
          {
            source: "172.31.2.2",
            target: "172.31.2.1",
            cost: 1,
            cost_text: "1.000",
          },
          {
            source: "172.31.2.2",
            cost: 1,
            cost_text: "1.000",
          },
        ],
      },
    ],
    [
      {
        source: "172.31.2.100",
        target: "172.31.0.1",
        cost: 1,
        cost_text: "1.000",
      },
      {
        source: "172.31.0.1",
        target: "172.31.1.100",
        cost: 1,
        cost_text: "1.000",
      },
      {
        cost: 1,
        cost_text: "1.000",
        source: "172.31.2.2",
      },
    ],
  ],
]);
const addNodeLinksJSONData = new Map([
  [
    [
      {
        flatNodes: {
          "172.31.0.5": {
            id: "172.31.0.5",
            local_addresses: ["172.31.0.2"],
          },
          "172.31.1.100": {
            id: "172.31.1.100",
          },
          "172.31.2.100": {
            id: "172.31.2.100",
            local_addresses: ["172.31.2.1", "172.31.2.2"],
          },
          "172.31.2.101": {
            id: "172.31.2.101",
          },
          "172.31.2.102": {
            id: "172.31.2.102",
          },
        },
        links: [
          {
            source: "172.31.2.1",
            target: "172.31.0.1",
            cost: 1,
            cost_text: "1.000",
          },
          {
            source: "172.31.0.5",
            target: "172.31.1.100",
            cost: 1,
            cost_text: "1.000",
          },
          {
            source: "172.31.2.100",
            target: "172.31.1.100",
            cost: 1,
            cost_text: "1.000",
          },
          {
            source: "172.31.1.100",
            target: "172.31.1.100",
            cost: 1,
            cost_text: "1.000",
          },
          {
            source: "172.31.2.100",
            target: "172.31.2.101",
            cost: 1,
            cost_text: "0.000",
          },
        ],
      },
    ],
    [
      {
        id: "172.31.0.5",
        local_addresses: ["172.31.0.2"],
        linkCount: 1,
      },
      {
        id: "172.31.1.100",
        linkCount: 2,
      },
      {
        id: "172.31.2.100",
        local_addresses: ["172.31.2.1", "172.31.2.2"],
        linkCount: 2,
      },
      {
        id: "172.31.2.101",
        linkCount: 1,
      },
      {
        id: "172.31.2.102",
        linkCount: 0,
      },
    ],
  ],
]);
const rawJSONData = new Map([
  [
    [
      {
        nodes: [
          {
            id: "172.31.0.5",
            local_addresses: ["172.31.0.2"],
          },
          {
            id: "172.31.1.100",
          },
          {
            id: "172.31.2.100",
            local_addresses: ["172.31.2.1", "172.31.2.2"],
          },
        ],
        links: [
          {
            source: "172.31.2.1",
            target: "172.31.0.1",
            cost: 1,
            cost_text: "1.000",
          },
          {
            source: "172.31.0.5",
            target: "172.31.1.100",
            cost: 1,
            cost_text: "1.000",
          },
          {
            source: "172.31.2.1",
            target: "172.31.1.100",
            cost: 1,
            cost_text: "1.000",
          },
        ],
      },
      operations,
    ],
    {
      nodes: [
        {
          id: "172.31.0.5",
          local_addresses: ["172.31.0.2"],
          linkCount: 1,
        },
        {
          id: "172.31.1.100",
          linkCount: 2,
        },
        {
          id: "172.31.2.100",
          local_addresses: ["172.31.2.1", "172.31.2.2"],
          linkCount: 1,
        },
      ],
      links: [
        {
          source: "172.31.2.100",
          target: "172.31.0.1",
          cost: 1,
          cost_text: "1.000",
        },
        {
          source: "172.31.0.5",
          target: "172.31.1.100",
          cost: 1,
          cost_text: "1.000",
        },
        {
          source: "172.31.2.100",
          target: "172.31.1.100",
          cost: 1,
          cost_text: "1.000",
        },
      ],
      flatNodes: {
        "172.31.0.5": {
          id: "172.31.0.5",
          local_addresses: ["172.31.0.2"],
          linkCount: 1,
        },
        "172.31.1.100": {
          id: "172.31.1.100",
          linkCount: 2,
        },
        "172.31.2.100": {
          id: "172.31.2.100",
          local_addresses: ["172.31.2.1", "172.31.2.2"],
          linkCount: 1,
        },
      },
      nodeInterfaces: {
        "172.31.0.2": {
          id: "172.31.0.5",
          local_addresses: ["172.31.0.2"],
          linkCount: 1,
        },
        "172.31.2.1": {
          id: "172.31.2.100",
          local_addresses: ["172.31.2.1", "172.31.2.2"],
          linkCount: 1,
        },
        "172.31.2.2": {
          id: "172.31.2.100",
          local_addresses: ["172.31.2.1", "172.31.2.2"],
          linkCount: 1,
        },
      },
    },
  ],
]);

const operationsObj = {
  "Data deduplication and detection of dirty data by eigenvalues": [
    arrayDeduplication,
    arrayDeduplicationJSONData,
  ],
  "Flattened nodes array by id": [addFlatNodes, addFlatNodesJSONData],
  "Netjson multi-interface id process": [changeInterfaceID, changeInterfaceIDJSONData],
  "Add node linkCount field": [addNodeLinks, addNodeLinksJSONData],
};

describe("Some separated operations with netjson", () => {
  Object.keys(operationsObj).forEach((operationText) => {
    if (operationText === "Add node linkCount field") {
      test("Add node linkCount field", () => {
        const [operationFunc, operationDataMap] = operationsObj[operationText];
        operationDataMap.forEach((value, key) => {
          expect(operationFunc(...key)).toEqual(value);
        });
      });
    } else {
      test(operationText, () => {
        const [operationFunc, operationDataMap] = operationsObj[operationText];
        operationDataMap.forEach((value, key) => {
          const keyJsonStore = JSON.stringify(key);
          expect(operationFunc(...key)).toEqual(value);
          expect(JSON.stringify(key)).toBe(keyJsonStore);
        });
      });
    }
  });
});
describe("NetJSON multi-interface edge cases", () => {
  test("preserves links when endpoint IDs match inherited object properties", () => {
    const JSONData = {
      links: [{source: "toString", target: "node-b"}],
      nodeInterfaces: {},
    };

    expect(changeInterfaceID(JSONData)).toEqual([
      {source: "toString", target: "node-b"},
    ]);
  });

  test('remaps link endpoint 0 when a node declares local_addresses with "0"', () => {
    const result = dealJSONData({
      nodes: [
        {
          id: "router-1",
          local_addresses: ["0"],
        },
        {
          id: "router-2",
        },
      ],
      links: [{source: 0, target: "router-2"}],
    });

    expect(result.links).toEqual([{source: "router-1", target: "router-2"}]);
  });

  test("preserves direct node IDs before resolving local_addresses aliases", () => {
    const result = dealJSONData({
      nodes: [{id: "A", local_addresses: ["B"]}, {id: "B"}, {id: "C"}],
      links: [{source: "B", target: "C"}],
    });

    expect(result.links).toEqual([{source: "B", target: "C"}]);
  });
});

describe("Overall operation with netjson", () => {
  test("Deal with raw JSONData", () => {
    rawJSONData.forEach((value, key) => {
      expect(dealJSONData(...key)).toEqual(value);
    });
  });
});
