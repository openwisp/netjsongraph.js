/* eslint-disable no-underscore-dangle */
import KDBush from "kdbush";
import {geojsonToNetjson as convertGeojson, isPolygon} from "./netjsongraph.geojson";
import getLeaflet from "./leaflet-loader";

// The zoom step Leaflet applies: zoomSnap, or whole levels without 3D support
const getZoomSnap = (self) =>
  getLeaflet(true)?.Browser?.any3d === false ? 1 : self.leaflet?.options?.zoomSnap;

const isPoint = (node) =>
  !(node.properties && node.properties._featureType) ||
  node.properties._featureType === "Point";

// Points and the nodes which stand for Polygon features can be clustered
const isClusterable = (node) => isPoint(node) || isPolygon(node);

/**
 * Group the nodes which are drawn close to each other, as makeCluster does,
 * without changing them.
 *
 * @param {Object} config  NetJSONGraph config
 * @param {Array}  nodes   Nodes which can be clustered
 * @param {Array}  points  Pixel coordinates ({x, y}) of each node
 * @returns {{locationGroups: Map, isolated: Array}} The nodes close to each
 *   node which is not yet in a group, by pixel location and then by
 *   clusteringAttribute, and the nodes which are far from any other
 */
const groupNearbyNodes = (config, nodes, points) => {
  const index = new KDBush(nodes.length);
  points.forEach(({x, y}) => index.add(x, y));
  index.finish();
  const visited = new Set();
  const locationGroups = new Map();
  const isolated = [];
  nodes.forEach((node, i) => {
    if (visited.has(node)) {
      return;
    }
    const {x, y} = points[i];
    // Find all neighbors within clusterRadius in pixel space
    // For a node at (x, y), find all nodes (xi, yi) such that:
    // sqrt((xi - x)^2 + (yi - y)^2) <= clusterRadius
    // This is the Euclidean distance formula in 2D.
    const neighbors = index.within(x, y, config.clusterRadius).map((id) => nodes[id]);
    if (neighbors.length > 1) {
      // Group by rounded pixel location (to avoid floating point issues)
      const key = `${Math.round(x)},${Math.round(y)}`;
      if (!locationGroups.has(key)) {
        locationGroups.set(key, new Map());
      }
      const groupByAttribute = locationGroups.get(key);
      // Further group by attribute if configured (e.g., status)
      neighbors.forEach((n) => {
        if (visited.has(n)) {
          return;
        }
        const attr = config.clusteringAttribute
          ? n.properties?.[config.clusteringAttribute]
          : "default";
        if (!groupByAttribute.has(attr)) {
          groupByAttribute.set(attr, []);
        }
        groupByAttribute.get(attr).push(n);
        visited.add(n);
      });
    } else {
      // Node is isolated, not clustered
      visited.add(node);
      isolated.push(node);
    }
  });
  return {locationGroups, isolated};
};

/**
 * @class
 * NetJSONGraphUtil - Core utility functions for data manipulation and processing.
 *
 * Main Responsibilities:
 * - Data validation and type checking (isNetJSON, isGeoJSON, etc.)
 * - Data transformation and conversion operations
 * - Spatial indexing and clustering algorithms
 * - Node/link information generation and tooltips
 * - Manage URL fragment state apply, update, remove
 */
class NetJSONGraphUtil {
  /**
   * @function
   * @name JSONParamParse
   *
   * Perform different operations to call NetJSONDataParse function according to different Param types.
   * @param  {object|string}  JSONParam   Url or JSONData
   *
   * @return {object}    A promise object of JSONData
   */

  JSONParamParse(JSONParam) {
    if (typeof JSONParam === "string") {
      return fetch(JSONParam, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "include",
      })
        .then((response) => response)
        .catch((msg) => {
          console.error(msg);
        });
    }
    return Promise.resolve(JSONParam);
  }

  async paginatedDataParse(JSONParam) {
    let res;
    let data;
    try {
      let paginatedResponse = await this.utils.JSONParamParse(JSONParam);
      if (paginatedResponse.json) {
        // eslint-disable-next-line no-await-in-loop
        res = await paginatedResponse.json();
        data = res.results ? res.results : res;
        while (res.next && data.nodes.length <= this.config.maxPointsFetched) {
          // eslint-disable-next-line no-await-in-loop
          paginatedResponse = await this.utils.JSONParamParse(res.next);
          // eslint-disable-next-line no-await-in-loop
          res = await paginatedResponse.json();
          data.nodes = data.nodes.concat(res.results.nodes);
          data.links = data.links.concat(res.results.links);

          if (res.next) {
            this.hasMoreData = true;
          } else {
            this.hasMoreData = false;
          }
        }
      } else {
        data = paginatedResponse;
      }
    } catch (e) {
      console.error(e);
    }

    return data;
  }

  async getBBoxData(JSONParam, bounds) {
    let data;
    try {
      // eslint-disable-next-line prefer-destructuring
      JSONParam = JSONParam[0].split("?")[0];
      // eslint-disable-next-line no-underscore-dangle
      const url = `${JSONParam}bbox?swLat=${bounds._southWest.lat}&swLng=${bounds._southWest.lng}&neLat=${bounds._northEast.lat}&neLng=${bounds._northEast.lng}`;
      // eslint-disable-next-line no-await-in-loop
      const res = await this.utils.JSONParamParse(url);
      data = await res.json();
    } catch (e) {
      console.error(e);
    }
    return data;
  }

  /**
   * @function
   * @name dateParse
   *
   * Parse the time in the browser's current time zone based on the incoming matching rules.
   * The exec result must be [date, year, month, day, hour, minute, second, millisecond?]
   *
   * @param  {string}          dateString
   * @param  {object(RegExp)}  parseRegular
   * @param  {number}          hourDiffer    you can custom time difference, default is the standard time difference

   *
   * @return {string}    Date string
   */

  dateParse({
    dateString,
    parseRegular = /^([1-9]\d{3})-(\d{1,2})-(\d{1,2})T(\d{1,2}):(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?Z$/,
    hourDiffer = new Date().getTimezoneOffset() / 60,
  }) {
    const dateParseArr = parseRegular.exec(dateString);
    if (!dateParseArr || dateParseArr.length < 7) {
      console.error("Date doesn't meet the specifications.");
      return "";
    }
    const dateNumberFields = ["dateYear", "dateMonth", "dateDay", "dateHour"];
    const dateNumberObject = {};
    const leapYear =
      (dateParseArr[1] % 4 === 0 && dateParseArr[1] % 100 !== 0) ||
      dateParseArr[1] % 400 === 0;
    const limitBoundaries = new Map([
      ["dateMonth", 12],
      ["dateDay", [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]],
      ["dateHour", 24],
    ]);

    for (let i = dateNumberFields.length; i > 0; i -= 1) {
      dateNumberObject[dateNumberFields[i - 1]] = parseInt(dateParseArr[i], 10);
    }

    let carry = -hourDiffer;
    let limitBoundary;
    for (let i = dateNumberFields.length; i > 0; i -= 1) {
      if (dateNumberFields[i - 1] === "dateYear") {
        dateNumberObject[dateNumberFields[i - 1]] += carry;
        break;
      } else if (dateNumberFields[i - 1] === "dateDay") {
        limitBoundary = limitBoundaries.get("dateDay")[dateNumberObject.dateMonth - 1];
      } else {
        limitBoundary = limitBoundaries.get(dateNumberFields[i - 1]);
      }

      let calculateResult = dateNumberObject[dateNumberFields[i - 1]] + carry;

      if (dateNumberFields[i - 1] === "dateHour") {
        if (calculateResult < 0) {
          carry = -1;
        } else if (calculateResult >= limitBoundary) {
          carry = 1;
        } else {
          carry = 0;
        }
      } else if (calculateResult <= 0) {
        carry = -1;
      } else if (calculateResult > limitBoundary) {
        carry = 1;
      } else {
        carry = 0;
      }

      if (carry === 1) {
        calculateResult -= limitBoundary;
      } else if (carry < 0) {
        if (dateNumberFields[i - 1] === "dateDay") {
          limitBoundary =
            limitBoundaries.get("dateDay")[
              (dateNumberObject[dateNumberFields[i - 1]] + 10) % 11
            ];
        }
        calculateResult += limitBoundary;
      }

      dateNumberObject[dateNumberFields[i - 1]] = calculateResult;
    }

    return `${dateNumberObject.dateYear}.${this.numberMinDigit(
      dateNumberObject.dateMonth,
    )}.${this.numberMinDigit(dateNumberObject.dateDay)} ${this.numberMinDigit(
      dateNumberObject.dateHour,
    )}:${this.numberMinDigit(dateParseArr[5])}:${this.numberMinDigit(
      dateParseArr[6],
    )}${dateParseArr[7] ? `.${this.numberMinDigit(dateParseArr[7], 3)}` : ""}`;
  }

  /**
   * Guaranteed minimum number of digits
   *
   * @param  {number}      number
   * @param  {number}      digit      min digit
   * @param  {string}      filler
   *
   * @return {string}
   */
  numberMinDigit(number, digit = 2, filler = "0") {
    return (Array(digit).join(filler) + number).slice(-digit);
  }

  /**
   * Judge parameter type
   *
   * @return {bool}
   */
  isObject(x) {
    return Object.prototype.toString.call(x).slice(8, 14) === "Object";
  }

  /**
   * Judge parameter type
   *
   * @return {bool}
   */
  isArray(x) {
    return Object.prototype.toString.call(x).slice(8, 13) === "Array";
  }

  /**
   * Judge parameter is a dom element.
   *
   * @return {bool}
   */
  isElement(o) {
    return typeof HTMLElement === "object"
      ? o instanceof HTMLElement // DOM2
      : o &&
          typeof o === "object" &&
          o !== null &&
          o.nodeType === 1 &&
          typeof o.nodeName === "string";
  }

  /**
   * Judge parameter is a NetJSON network graph object.
   *
   * @return {bool}
   */
  isNetJSON(param) {
    if (param.nodes && param.links) {
      return (
        this.isObject(param) && this.isArray(param.nodes) && this.isArray(param.links)
      );
    }

    return false;
  }

  /**
   * Judge parameter is GeoJSON object.
   *
   * @return {bool}
   */
  isGeoJSON(param) {
    if (param.type && param.type === "FeatureCollection") {
      return this.isObject(param) && this.isArray(param.features);
    }

    if (param.type && param.type === "Feature") {
      return this.isObject(param) && this.isArray(param.geometry);
    }

    return false;
  }

  /**
   * Thin wrapper calling the dedicated converter in netjsongraph.geojson.js.
   * Keeping it here preserves public API while moving heavy logic out.
   */
  geojsonToNetjson(geojson) {
    return convertGeojson(geojson);
  }

  deepCopy(obj) {
    if (obj === null || typeof obj !== "object") {
      return obj;
    }
    if (Array.isArray(obj)) {
      return obj.map((item) => this.deepCopy(item));
    }
    const result = {};
    const keys = Object.keys(obj);
    keys.forEach((key) => {
      result[key] = this.deepCopy(obj[key]);
    });
    return result;
  }

  /**
   * Fast deep copy using structuredClone if available, fallback to JSON.parse(JSON.stringify())
   * @param {any} obj - The object to deep copy
   * @return {any} - Deep copied object
   */
  fastDeepCopy(obj) {
    if (typeof structuredClone === "function") {
      return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
  }

  /**
   * merge two object deeply
   *
   * @param  {object}
   *
   * @return {object}      targetObj
   */
  deepMergeObj(...args) {
    const objs = [...args].reverse();
    const len = objs.length;

    for (let i = 0; i < len - 1; i += 1) {
      const originObj = objs[i];
      const targetObj = objs[i + 1];
      if (
        originObj &&
        targetObj &&
        this.isObject(targetObj) &&
        this.isObject(originObj)
      ) {
        Object.keys(originObj).forEach((attr) => {
          if (
            !targetObj[attr] ||
            !(this.isObject(targetObj[attr]) && this.isObject(originObj[attr]))
          ) {
            targetObj[attr] = originObj[attr];
          } else {
            this.deepMergeObj(targetObj[attr], originObj[attr]);
          }
        });
      } else if (!targetObj) {
        objs[i + 1] = originObj;
      }
    }

    return objs[len - 1];
  }

  /**
   * Create clusters of nodes based on spatial proximity and optional attribute grouping.
   * Mathematical reasoning and operations are explained inline.
   */
  makeCluster(self) {
    // Separate original nodes from those eligible for clustering.
    // Point features (or nodes without an explicit _featureType flag) and the
    // nodes which stand for Polygon features should be clustered.
    const {nodes: allNodes, links} = self.data;

    // Candidates for clustering and nodes to always stay unclustered (e.g. LineString endpoints).
    const nodes = allNodes.filter(isClusterable);
    const nonClusterNodes = allNodes.filter((n) => !isClusterable(n));
    const nonClusterLinks = [];
    const clusters = [];
    const nodeMap = new Map();

    // Mark non-clusterable nodes ahead of time so link filtering works later on.
    nonClusterNodes.forEach((n) => nodeMap.set(n.id, null));
    let clusterId = 0;

    // 1. Project all nodes to screen (pixel) coordinates for spatial clustering
    nodes.forEach((node) => {
      // Normalize location reference (GeoJSON may store it under properties.location)
      const loc = (node.properties && node.properties.location) || node.location;
      if (!loc || loc.lat === undefined || loc.lng === undefined) {
        return; // Skip nodes without valid coordinates
      }

      // Ensure `node.location` exists for downstream code
      node.location = loc;

      // Preserve original geographic coordinates and restore them on every pass
      if (!node._origLocation) {
        node._origLocation = {lat: loc.lat, lng: loc.lng};
      } else {
        loc.lat = node._origLocation.lat;
        loc.lng = node._origLocation.lng;
      }

      // Convert geographic coordinates (lat, lng) to pixel coordinates (x, y)
      const pt = self.leaflet.latLngToContainerPoint([loc.lat, loc.lng]);
      node.x = pt.x;
      node.y = pt.y;

      node.cluster = null;
    });

    // Helper to get cluster symbol size (for overlap calculations)
    const symbolSizeSetting =
      self.config &&
      self.config.mapOptions &&
      self.config.mapOptions.clusterConfig &&
      self.config.mapOptions.clusterConfig.symbolSize;
    const getClusterSymbolSize = (count) => {
      if (typeof symbolSizeSetting === "function") {
        try {
          return symbolSizeSetting(count);
        } catch (e) {
          return 30; // fallback
        }
      }
      if (Array.isArray(symbolSizeSetting)) {
        return symbolSizeSetting[0] || 30;
      }
      return typeof symbolSizeSetting === "number" ? symbolSizeSetting : 30;
    };

    // 2-4. Group the nodes close to each other, by attribute
    const {locationGroups, isolated} = groupNearbyNodes(
      self.config,
      nodes,
      // Pixel coordinates set above
      nodes,
    );
    isolated.forEach((node) => {
      nodeMap.set(node.id, null);
      nonClusterNodes.push(node);
    });

    // 5. For each pixel location, process attribute groups
    locationGroups.forEach((attributeGroups) => {
      const groupsArray = Array.from(attributeGroups.entries());
      const groupsCount = groupsArray.length;

      // Find the largest symbol size among all groups (for overlap math)
      let maxSymbolSize = 0;
      groupsArray.forEach(([, gNodes]) => {
        const sz = getClusterSymbolSize(gNodes.length);
        if (sz > maxSymbolSize) {
          maxSymbolSize = sz;
        }
      });

      // Base separation (minimum distance between clusters)
      const baseSeparation =
        typeof self.config.clusterSeparation === "number"
          ? self.config.clusterSeparation
          : Math.max(10, Math.floor(self.config.clusterRadius / 2));

      // --- Separation Radius Calculation ---
      // If there are multiple attribute groups, arrange them in a circle
      // The minimal radius R is chosen so that the chord length between adjacent clusters
      // (2R * sin(pi/n)) is at least maxSymbolSize, where n = number of groups
      // Formula: R >= maxSymbolSize / (2 * sin(pi/n))
      let requiredRadius = 0;
      if (groupsCount > 1) {
        const angle = Math.PI / groupsCount;
        const sin = Math.sin(angle);
        if (sin > 0) {
          requiredRadius = maxSymbolSize / (2 * sin);
        }
      }
      // Final separation in pixels (ensures no overlap)
      // separationPx = max(baseSeparation, requiredRadius + 4)
      const separationPx = Math.max(baseSeparation, requiredRadius + 4);

      // eslint-disable-next-line no-unused-vars
      groupsArray.forEach(([, groupNodes], idx) => {
        if (groupNodes.length > 1) {
          // --- Centroid Calculation ---
          // Compute arithmetic mean of lat/lng for all nodes in the group
          // centroidLat = (lat1 + lat2 + ... + latN) / N
          // centroidLng = (lng1 + lng2 + ... + lngN) / N
          let centroidLng = 0;
          let centroidLat = 0;
          groupNodes.forEach((n) => {
            n.cluster = clusterId;
            nodeMap.set(n.id, n.cluster);
            centroidLng += n.location.lng;
            centroidLat += n.location.lat;
          });
          centroidLng /= groupNodes.length;
          centroidLat /= groupNodes.length;

          // --- Circular Arrangement for Multiple Attribute Groups ---
          if (groupsCount > 1) {
            // Each group is offset from the centroid by separationPx along a unique angle
            // angle_k = 2 * pi * idx / n
            // offsetX = separationPx * cos(angle_k), offsetY = separationPx * sin(angle_k)
            const angle = (2 * Math.PI * idx) / groupsCount;
            const basePoint = self.leaflet.latLngToContainerPoint([
              centroidLat,
              centroidLng,
            ]);
            // Offset in pixel space
            const offsetPoint = [
              basePoint.x + separationPx * Math.cos(angle),
              basePoint.y + separationPx * Math.sin(angle),
            ];
            // Convert back to lat/lng for display
            const offsetLatLng = self.leaflet.containerPointToLatLng(offsetPoint);
            centroidLng = offsetLatLng.lng;
            centroidLat = offsetLatLng.lat;
          }

          const cluster = {
            id: clusterId,
            cluster: true,
            name: groupNodes.length,
            value: [centroidLng, centroidLat],
            childNodes: groupNodes,
            ...self.config.mapOptions.clusterConfig,
          };

          if (self.config.clusteringAttribute) {
            const category = self.config.nodeCategories.find(
              (cat) =>
                cat.name ===
                groupNodes[0].properties?.[self.config.clusteringAttribute],
            );
            if (category) {
              cluster.itemStyle = {
                ...cluster.itemStyle,
                color: category.nodeStyle.color,
              };
            }
          }

          clusters.push(cluster);
          clusterId += 1;
        } else if (groupNodes.length === 1) {
          // Always treat single nodes as non-clustered
          const node = groupNodes[0];
          nodeMap.set(node.id, null);
          nonClusterNodes.push(node);
        }
      });
    });

    // Only keep links between non-clustered nodes
    links.forEach((link) => {
      if (nodeMap.get(link.source) === null && nodeMap.get(link.target) === null) {
        nonClusterLinks.push(link);
      }
    });

    // --- Screen-Space Repulsion: Final Overlap Prevention ---
    // After initial placement, apply a simple force-directed repulsion to clusters and single nodes
    const repulsionElements = [
      ...clusters.map((c) => ({
        ref: c,
        isCluster: true,
        count: c.childNodes.length,
        get value() {
          return c.value;
        },
        set value([lng, lat]) {
          c.value = [lng, lat];
        },
      })),
      // Polygons are not drawn as markers, hence they do not push others away
      ...nonClusterNodes.filter(isPoint).map((n) => ({
        ref: n,
        isCluster: false,
        count: 1,
        get value() {
          return [n.location.lng, n.location.lat];
        },
        set value([lng, lat]) {
          n.location.lng = lng;
          n.location.lat = lat;
        },
      })),
    ];

    if (repulsionElements.length > 1) {
      // Prepare elements with positions and radii
      const elements = repulsionElements.map((el) => {
        // Convert lat/lng to pixel coordinates
        const [lng, lat] = el.value;
        const pt = self.leaflet.latLngToContainerPoint([lat, lng]);
        return {
          ref: el.ref,
          isCluster: el.isCluster,
          x: pt.x,
          y: pt.y,
          r: getClusterSymbolSize(el.count) / 2, // radius in pixels
          setValue: ([newLng, newLat]) => {
            el.value = [newLng, newLat];
          },
        };
      });

      const padding = 4; // extra space to avoid visual overlap
      const maxIterations = 5;
      for (let iter = 0; iter < maxIterations; iter += 1) {
        let adjusted = false;
        for (let i = 0; i < elements.length; i += 1) {
          for (let j = i + 1; j < elements.length; j += 1) {
            // Compute distance between centers
            const dx = elements[j].x - elements[i].x;
            const dy = elements[j].y - elements[i].y;
            const dist = Math.hypot(dx, dy);
            // Minimum allowed distance = sum of radii + padding
            const minDist = elements[i].r + elements[j].r + padding;
            if (dist > 0 && dist < minDist) {
              // Push apart
              const shift = (minDist - dist) / 2;
              const nx = dx / dist;
              const ny = dy / dist;
              elements[i].x -= nx * shift;
              elements[i].y -= ny * shift;
              elements[j].x += nx * shift;
              elements[j].y += ny * shift;
              adjusted = true;
            }
          }
        }
        if (!adjusted) {
          break;
        }
      }

      // Commit adjusted positions back to objects (convert to lat/lng)
      elements.forEach((el) => {
        const latlng = self.leaflet.containerPointToLatLng([el.x, el.y]);
        if (el.isCluster) {
          el.ref.value = [latlng.lng, latlng.lat];
        } else {
          el.ref.location.lng = latlng.lng;
          el.ref.location.lat = latlng.lat;
        }
      });
    }

    return {clusters, nonClusterNodes, nonClusterLinks};
  }

  /**
   * @function
   * @name updateMetadata
   *
   * @this  {object}   NetJSONGraph object
   *
   */
  updateMetadata() {
    if (this.config.metadata) {
      const metaData = this.utils.getMetadata(this.data);
      const metadataContainer = document.querySelector(".njg-metaData");
      const metadataChildren = document.querySelectorAll(".njg-metaDataItems");

      for (let i = 0; i < metadataChildren.length; i += 1) {
        metadataChildren[i].remove();
      }

      Object.keys(metaData).forEach((key) => {
        const metaDataItems = document.createElement("div");
        metaDataItems.classList.add("njg-metaDataItems");
        const keyLabel = document.createElement("span");
        keyLabel.setAttribute("class", "njg-keyLabel");
        const valueLabel = document.createElement("span");
        valueLabel.setAttribute("class", "njg-valueLabel");
        keyLabel.innerHTML = key;
        valueLabel.innerHTML = metaData[key];
        metaDataItems.appendChild(keyLabel);
        metaDataItems.appendChild(valueLabel);
        metadataContainer.appendChild(metaDataItems);
      });
    }
  }

  /**
   * @function
   * @name getMetadata
   *
   * Get metadata dom string.
   *
   * @this   {object}   NetJSONGraph object
   * @return {string}   Dom string
   */
  getMetadata(data) {
    const attrs = [
      "protocol",
      "version",
      "revision",
      "metric",
      "router_id",
      "topology_id",
    ];
    const metadata = data;
    const metaDataObj = {};

    if (metadata.label) {
      metaDataObj.label = metadata.label;
    }
    attrs.forEach((attr) => {
      if (metadata[attr]) {
        metaDataObj[attr] = metadata[attr];
      }
    });

    // The nodes of polygons are not drawn, hence they are counted apart
    const polygons = metadata.nodes.filter(isPolygon).length;
    metaDataObj.nodes = metadata.nodes.length - polygons;
    metaDataObj.links = metadata.links.length;
    if (polygons) {
      metaDataObj.polygons = polygons;
    }
    return metaDataObj;
  }

  /**
   * @function
   * @name nodeInfo
   *
   * Parse the information of incoming node data.
   * @param  {object}    node
   *
   * @return {string}    html dom string
   */

  nodeInfo(node) {
    const nodeInfo = {};

    // Show public id/label only when they were provided by the data source.
    // eslint-disable-next-line no-underscore-dangle
    const identityIsPublic = !node._generatedIdentity;

    if (identityIsPublic) {
      nodeInfo.id = node.id;
      if (node.label && typeof node.label === "string") {
        nodeInfo.label = node.label;
      }
    }

    if (node.name) {
      nodeInfo.name = node.name;
    }
    if (node.location) {
      nodeInfo.location = node.location;
    }

    // Clients: show numeric total as `clients`; if array exists, also add `clients [i]` entries
    let clientsArray = null;
    if (Array.isArray(node.clients)) {
      clientsArray = node.clients;
    } else if (node.properties && Array.isArray(node.properties.clients)) {
      clientsArray = node.properties.clients;
    }

    let clientsTotal = 0;
    if (clientsArray) {
      clientsTotal = clientsArray.length;
    } else if (typeof node.clients === "number") {
      clientsTotal = node.clients;
    } else if (node.properties && typeof node.properties.clients === "number") {
      clientsTotal = node.properties.clients;
    }

    if (clientsTotal > 0) {
      nodeInfo.clients = clientsTotal;
    }
    if (clientsArray && clientsArray.length) {
      clientsArray.forEach((c, idx) => {
        nodeInfo[`clients [${idx + 1}]`] = c;
      });
    }

    // Helper to copy values while formatting a few known fields
    const normalizeValue = (key, val) => {
      if (key === "location" && val && typeof val === "object") {
        return {lat: val.lat, lng: val.lng};
      }
      if (key === "time" && typeof val === "string") {
        return this.dateParse({dateString: val});
      }
      return val;
    };

    // Decide which object is the primary source for the sidebar:
    // 1) If the render pipeline attached a `_source` snapshot, prefer that.
    // 2) Otherwise, fallback to the standard `node` object (including `properties`).
    const source = node._source && this.isObject(node._source) ? node._source : node;

    // Copy top-level fields from the source, excluding internals and fields we normalize separately.
    Object.keys(source).forEach((key) => {
      if (
        key === "properties" ||
        key === "clients" ||
        key === "_source" ||
        key === "_generatedIdentity" ||
        key === "local_addresses" ||
        key === "linkCount"
      ) {
        return;
      }
      const val = normalizeValue(key, source[key]);
      if (val !== undefined && val !== null && val !== "") {
        nodeInfo[key] = val;
      }
    });

    // Include ALL fields under `properties` as-is (normalized), so any custom
    // dataset-specific keys show up automatically. Nested structures are preserved.
    if (source.properties && this.isObject(source.properties)) {
      Object.keys(source.properties).forEach((key) => {
        if (key === "clients" || key === "_featureIndex" || key === "_featureType") {
          return;
        }
        const val = normalizeValue(key, source.properties[key]);
        if (
          val !== undefined &&
          val !== null &&
          !(typeof val === "string" && val.trim() === "")
        ) {
          nodeInfo[key] = val;
        }
      });
    }
    if (node.linkCount) {
      nodeInfo.links = node.linkCount;
    }
    if (Array.isArray(source.local_addresses)) {
      const normalized = source.local_addresses
        .map((entry) => {
          if (typeof entry === "string") {
            return entry;
          }
          if (entry && typeof entry.address === "string") {
            return entry.address;
          }
          return null;
        })
        .filter((v) => v);
      if (normalized.length) {
        nodeInfo.localAddresses = normalized;
      }
    }
    if (node.local_addresses) {
      nodeInfo.localAddresses = node.local_addresses;
    }

    return nodeInfo;
  }

  createTooltipItem(key, value) {
    const item = document.createElement("div");
    item.classList.add("njg-tooltip-item");
    const keyLabel = document.createElement("span");
    keyLabel.setAttribute("class", "njg-tooltip-key");
    const valueLabel = document.createElement("span");
    valueLabel.setAttribute("class", "njg-tooltip-value");
    keyLabel.textContent = key;
    valueLabel.textContent = value;
    item.appendChild(keyLabel);
    item.appendChild(valueLabel);
    return item;
  }

  getNodeTooltipInfo(node) {
    const container = document.createElement("div");
    container.classList.add("njg-tooltip-inner");

    // Show public id/label only when they were provided by the data source.
    // eslint-disable-next-line no-underscore-dangle
    const identityIsPublic = !node._generatedIdentity;

    if (identityIsPublic && node.id) {
      container.appendChild(this.createTooltipItem("id", node.id));
    }
    if (identityIsPublic && node.label && typeof node.label === "string") {
      container.appendChild(this.createTooltipItem("label", node.label));
    }

    if (node.properties) {
      Object.keys(node.properties).forEach((key) => {
        if (typeof node.properties[key] === "object" || key.startsWith("_")) {
          return;
        }
        if ((key === "id" || key === "label") && identityIsPublic) {
          return;
        }
        if (key === "location") {
          container.appendChild(
            this.createTooltipItem(
              "location",
              `${Math.round(node.properties.location.lat * 1000) / 1000}, ${
                Math.round(node.properties.location.lng * 1000) / 1000
              }`,
            ),
          );
        } else if (key === "time") {
          const time = this.dateParse({
            dateString: node.properties[key],
          });
          container.appendChild(this.createTooltipItem("time", time));
        } else {
          container.appendChild(
            this.createTooltipItem(`${key.replace(/_/g, " ")}`, node.properties[key]),
          );
        }
      });
    }
    if (node.linkCount) {
      container.appendChild(this.createTooltipItem("Links", node.linkCount));
    }
    if (node.local_addresses) {
      container.appendChild(
        this.createTooltipItem("Local Addresses", node.local_addresses.join("\n")),
      );
    }
    return container;
  }

  getLinkTooltipInfo(link) {
    const container = document.createElement("div");
    container.classList.add("njg-tooltip-inner");

    const isGeneratedId = (val) => typeof val === "string" && val.startsWith("gjn_");

    if (!isGeneratedId(link.source)) {
      container.appendChild(this.createTooltipItem("source", link.source));
    }
    if (!isGeneratedId(link.target)) {
      container.appendChild(this.createTooltipItem("target", link.target));
    }

    if (link.cost !== undefined && link.cost !== null) {
      container.appendChild(this.createTooltipItem("cost", link.cost));
    }

    if (link.properties) {
      Object.keys(link.properties).forEach((key) => {
        const val = link.properties[key];
        if (val === undefined || val === null) {
          return;
        }

        if (key === "time") {
          const time = this.dateParse({dateString: val});
          container.appendChild(this.createTooltipItem("time", time));
        } else {
          container.appendChild(
            this.createTooltipItem(`${key.replace(/_/g, " ")}`, val),
          );
        }
      });
    }
    return container;
  }

  /**
   * @function
   * @name linkInfo
   *
   * Parse the infomation of incoming link data.
   * @param  {object}    link
   *
   * @return {string}    html dom string
   */

  linkInfo(link) {
    const linkInfo = {};

    const isGeneratedId = (val) => typeof val === "string" && val.startsWith("gjn_");

    // Only include source/target if they are not autogenerated ids
    if (!isGeneratedId(link.source)) {
      linkInfo.source = link.source;
    }
    if (!isGeneratedId(link.target)) {
      linkInfo.target = link.target;
    }

    if (link.cost !== undefined && link.cost !== null) {
      linkInfo.cost = link.cost;
    }

    if (link.properties) {
      Object.keys(link.properties).forEach((key) => {
        const val = link.properties[key];
        if (val === undefined || val === null) {
          return;
        }

        if (key === "time") {
          const time = this.dateParse({dateString: val});
          linkInfo[key] = time;
        } else {
          linkInfo[key.replace(/_/g, " ")] = val;
        }
      });
    }

    return linkInfo;
  }

  generateStyle(styleConfig, item) {
    const styles = typeof styleConfig === "function" ? styleConfig(item) : styleConfig;
    return styles;
  }

  getNodeStyle(node, config, type) {
    let nodeStyleConfig;
    let nodeSizeConfig = {};
    let nodeEmphasisConfig = {};
    let categoryFound = false;

    if (node.category && config.nodeCategories && config.nodeCategories.length) {
      const category = config.nodeCategories.find((cat) => cat.name === node.category);

      if (category) {
        categoryFound = true;
        nodeStyleConfig = this.generateStyle(category.nodeStyle || {}, node);
        nodeSizeConfig = this.generateStyle(category.nodeSize || {}, node);

        let emphasisNodeStyle = {};
        let emphasisNodeSize = {};

        if (category.emphasis) {
          emphasisNodeStyle = this.generateStyle(
            category.emphasis.nodeStyle || {},
            node,
          );
          // Corrected typo: empahsis -> emphasis
          emphasisNodeSize = this.generateStyle(category.emphasis.nodeSize || {}, node);
          nodeEmphasisConfig = {
            nodeStyle: emphasisNodeStyle,
            nodeSize: emphasisNodeSize,
          };
        }
      }
    }

    if (!categoryFound) {
      if (type === "map") {
        const nodeConf = config.mapOptions && config.mapOptions.nodeConfig;
        nodeStyleConfig = this.generateStyle(
          (nodeConf && nodeConf.nodeStyle) || {},
          node,
        );
        nodeSizeConfig = this.generateStyle(
          (nodeConf && nodeConf.nodeSize) || {},
          node,
        );
      } else {
        const seriesConf = config.graphConfig && config.graphConfig.series;
        nodeStyleConfig = this.generateStyle(
          (seriesConf && seriesConf.nodeStyle) || {},
          node,
        );
        nodeSizeConfig = this.generateStyle(
          (seriesConf && seriesConf.nodeSize) || {},
          node,
        );
      }
    }

    return {nodeStyleConfig, nodeSizeConfig, nodeEmphasisConfig};
  }

  getLinkStyle(link, config, type) {
    let linkStyleConfig;
    let linkEmphasisConfig = {};
    if (link.category && config.linkCategories.length) {
      const category = config.linkCategories.find((cat) => cat.name === link.category);

      linkStyleConfig = this.generateStyle(category.linkStyle || {}, link);

      linkEmphasisConfig = {
        ...linkEmphasisConfig,
        linkStyle: category.emphasis
          ? this.generateStyle(category.emphasis.linkStyle || {}, link)
          : {},
      };
    } else if (type === "map") {
      linkStyleConfig = this.generateStyle(
        config.mapOptions.linkConfig.linkStyle,
        link,
      );
    } else {
      linkStyleConfig = this.generateStyle(config.graphConfig.series.linkStyle, link);
    }

    return {linkStyleConfig, linkEmphasisConfig};
  }

  getHighlightState() {
    if (!this.activeHighlightedElements) {
      this.activeHighlightedElements = [];
    }
    return this.activeHighlightedElements;
  }

  getLinkId(link) {
    if (!link) {
      return null;
    }
    return `${link.source}~${link.target}`;
  }

  getHighlightKey(type, data) {
    const utils = this.utils || this;
    return type === "node"
      ? `node:${data.id}`
      : `link:${utils.getLinkId.call(this, data)}`;
  }

  dispatchHighlightAction(action, type) {
    const payload = {
      type,
      seriesIndex: action.seriesIndex,
      dataIndex: action.dataIndex,
    };
    if (action.dataType) {
      payload.dataType = action.dataType;
    }
    this.echarts.dispatchAction(payload);
  }

  clearHighlight() {
    const utils = this.utils || this;
    const state = utils.getHighlightState.call(this);
    state.forEach((action) => {
      if (this.echarts && typeof this.echarts.dispatchAction === "function") {
        utils.dispatchHighlightAction.call(this, action.action, "downplay");
      }
    });
    state.length = 0;
    if (this.echarts && typeof this.echarts.dispatchAction === "function") {
      this.echarts.dispatchAction({type: "hideTip"});
    }
    return state;
  }

  getHighlightSeriesOptions() {
    if (!this.echarts || typeof this.echarts.getOption !== "function") {
      return [];
    }
    const option = this.echarts.getOption();
    return option && Array.isArray(option.series) ? option.series : [];
  }

  resolveHighlightAction(type, data, options = {}) {
    if (!data || (type === "node" && data.id == null)) {
      return null;
    }
    if (options.seriesIndex != null && options.dataIndex != null) {
      return {
        seriesIndex: options.seriesIndex,
        dataIndex: options.dataIndex,
        ...(options.dataType ? {dataType: options.dataType} : {}),
      };
    }
    const utils = this.utils || this;
    const series = utils.getHighlightSeriesOptions.call(this);
    for (let seriesIndex = 0; seriesIndex < series.length; seriesIndex += 1) {
      const serie = series[seriesIndex];
      if (serie && type === "node" && serie.type === "graph") {
        const nodes = serie.nodes || serie.data || [];
        const dataIndex = nodes.findIndex((item) => item && item.id === data.id);
        if (dataIndex !== -1) {
          return {seriesIndex, dataIndex, dataType: "node"};
        }
      } else if (
        serie &&
        type === "node" &&
        (serie.type === "scatter" || serie.type === "effectScatter")
      ) {
        const seriesData = serie.data || [];
        const dataIndex = seriesData.findIndex(
          (item) => item && item.node && item.node.id === data.id,
        );
        if (dataIndex !== -1) {
          return {seriesIndex, dataIndex};
        }
      }
      if (serie && type === "link" && serie.type === "graph") {
        const linkId = utils.getLinkId.call(this, data);
        const links = serie.links || serie.edges || [];
        const dataIndex = links.findIndex(
          (item) => item && utils.getLinkId.call(this, item) === linkId,
        );
        if (dataIndex !== -1) {
          return {seriesIndex, dataIndex, dataType: "edge"};
        }
      } else if (serie && type === "link" && serie.type === "lines") {
        const linkId = utils.getLinkId.call(this, data);
        const seriesData = serie.data || [];
        const dataIndex = seriesData.findIndex(
          (item) =>
            item && item.link && utils.getLinkId.call(this, item.link) === linkId,
        );
        if (dataIndex !== -1) {
          return {seriesIndex, dataIndex};
        }
      }
    }
    return null;
  }

  highlightElement(type, data, options = {}) {
    if (!data || (type === "node" && data.id == null)) {
      return this.activeHighlightedElements || [];
    }
    const utils = this.utils || this;
    const action = utils.resolveHighlightAction.call(this, type, data, options);
    const state = utils.getHighlightState.call(this);
    if (!action) {
      return state;
    }
    const key = utils.getHighlightKey.call(this, type, data);
    const activeIndex = state.findIndex((item) => item.key === key);
    if (options.toggle && activeIndex !== -1) {
      if (this.echarts && typeof this.echarts.dispatchAction === "function") {
        utils.dispatchHighlightAction.call(this, state[activeIndex].action, "downplay");
      }
      state.splice(activeIndex, 1);
    } else {
      if (!options.append) {
        utils.clearHighlight.call(this);
      }
      if (this.echarts && typeof this.echarts.dispatchAction === "function") {
        utils.dispatchHighlightAction.call(this, action, "highlight");
        if (options.openTooltip) {
          this.echarts.dispatchAction({
            type: "showTip",
            seriesIndex: action.seriesIndex,
            dataIndex: action.dataIndex,
            ...(action.dataType ? {dataType: action.dataType} : {}),
          });
        }
      }
      if (activeIndex === -1) {
        state.push({key, type, data, action});
      }
    }
    if (
      options.showInfo &&
      this.config &&
      typeof this.config.onClickElement === "function"
    ) {
      this.config.onClickElement.call(this, type, data);
    }
    return state;
  }

  highlightNode(nodeData, options = {}) {
    const utils = this.utils || this;
    return utils.highlightElement.call(this, "node", nodeData, options);
  }

  highlightLink(linkData, options = {}) {
    const utils = this.utils || this;
    return utils.highlightElement.call(this, "link", linkData, options);
  }

  /**
   * @function
   * @name showLoading
   * display loading animation
   *
   * @this {object}      netjsongraph
   *
   * @return {object}    html dom
   */

  showLoading() {
    let loadingContainer = this.el.querySelector(".njg-loadingContainer");

    if (!loadingContainer) {
      loadingContainer = document.createElement("div");
      loadingContainer.classList.add("njg-loadingContainer");
      loadingContainer.innerHTML = `
        <div class="loadingElement">
          <div class="loadingSprite"></div>
          <p class="loadingTip">Loading...</p>
        </div>
      `;

      this.el.appendChild(loadingContainer);
    } else {
      loadingContainer.style.visibility = "visible";
    }

    return loadingContainer;
  }

  /**
   * @function
   * @name hideLoading
   * cancel loading animation
   *
   * @this {object}      netjsongraph
   *
   * @return {object}    html dom
   */

  hideLoading() {
    const loadingContainer = this.el.querySelector(".njg-loadingContainer");

    if (loadingContainer) {
      loadingContainer.style.visibility = "hidden";
    }

    return loadingContainer;
  }

  createEvent() {
    const events = new Map();
    const eventsOnce = new Map();
    return {
      on(key, ...res) {
        events.set(key, [...(events.get(key) || []), ...res]);
      },
      once(key, ...res) {
        eventsOnce.set(key, [...(eventsOnce.get(key) || []), ...res]);
      },
      emit(key) {
        const funcs = events.get(key) || [];
        const funcsOnce = eventsOnce.get(key) || [];
        const res = funcs.map((func) => func());
        const resOnce = funcsOnce.map((func) => func());
        eventsOnce.delete(key);
        return [...res, ...resOnce];
      },
      delete(key) {
        events.delete(key);
        eventsOnce.delete(key);
      },
    };
  }

  /**
   * Parse the URL hash into a mapping of map IDs to their parameters.
   *
   * The URL hash may contain multiple fragments separated by `;`, where each
   * fragment corresponds to a single Netjsongraph.js instance on the page.
   * Each fragment must include an `id` parameter identifying the map, along
   * with additional parameters such as `nodeId` or `zoom`.
   *
   * Example:
   *   #id=map1&nodeId=2;id=map2&nodeId=4
   *
   * Result:
   *   {
   *     map1: URLSearchParams("id=map1&nodeId=2"),
   *     map2: URLSearchParams("id=map2&nodeId=4")
   *   }
   *
   * @returns {Object.<string, URLSearchParams>}
   *   An object mapping map IDs to their corresponding URLSearchParams.
   */
  parseUrlFragments() {
    let raw;
    try {
      raw = decodeURIComponent(window.location.hash.replace(/^#/, ""));
      // avoid breaking if the hash contains invalid characters
    } catch (e) {
      raw = window.location.hash.replace(/^#/, "");
    }
    const fragments = {};
    raw.split(";").forEach((fragmentStr) => {
      const params = new URLSearchParams(fragmentStr);
      const id = params.get("id");
      if (id != null) {
        fragments[id] = params;
      }
    });
    return fragments;
  }

  /**
   * Reverse of parseUrlFragments.
   *
   * Converts a fragments object (map IDs → URLSearchParams) back into
   * a semicolon-delimited string suitable for the URL hash.
   *
   * @param {Object.<string, URLSearchParams>} fragments
   * @returns {string}
   */
  updateUrlFragments(fragments, state, replace = false) {
    const newHash = Object.values(fragments)
      .map((urlParams) => urlParams.toString())
      .join(";");
    const method = replace ? "replaceState" : "pushState";

    const dispatchFragmentChange = (hash) => {
      window.dispatchEvent(
        new CustomEvent("fragmentchange", {
          detail: {fragments, state, hash: hash.replace(/^#/, "")},
        }),
      );
    };

    // Remove dangling "#" when no fragments remain.
    if (!newHash) {
      const url = window.location.pathname + window.location.search;
      window.history[method](state, "", url);
      dispatchFragmentChange("");
      return;
    }

    // We store the selected node's data to the browser's history state.
    // This allows the node's information to be retrieved instantly on a back/forward
    // button click without needing to re-parse the entire nodes list.
    // Apply additional encoding to values after URLSearchParams.toString().
    // This double-encoding ensures special characters are preserved
    // through the round-trip with parseUrlFragments' decodeURIComponent.
    // We avoid escaping ~ to keep URLs readable and compliant with the README.
    const safeHash = newHash.replace(
      /([^&=]+)=([^&;]*)/g,
      (match, key, value) =>
        `${key}=${encodeURIComponent(value.replace(/%7E/gi, "~"))}`,
    );
    window.history[method](state, "", `#${safeHash}`);
    dispatchFragmentChange(`#${safeHash}`);
  }

  addActionToUrl(self, params) {
    if (
      !self.config.bookmarkableActions.enabled ||
      !params.data ||
      params.data.cluster
    ) {
      return;
    }
    if (!self.nodeLinkIndex) {
      console.error("Lookup object for node or link not found.");
      return;
    }
    const fragments = this.parseUrlFragments();
    const {id} = self.config.bookmarkableActions;
    let nodeId;
    if (self.config.render === self.utils.graphRender) {
      if (params.dataType === "node") {
        nodeId = params.data.id;
      } else if (params.dataType === "edge") {
        const {source, target} = params.data;
        nodeId = `${source}~${target}`;
      }
    } else if (self.config.render === self.utils.mapRender) {
      if (params.seriesType === "scatter") {
        nodeId = params.data.node.id;
      } else if (params.seriesType === "lines") {
        const {source, target} = params.data.link;
        nodeId = `${source}~${target}`;
      }
    }
    if (!nodeId || !self.nodeLinkIndex[nodeId]) {
      console.error("nodeId not found in nodeLinkIndex lookup.");
      return;
    }
    // Clicking the element which is already open, e.g. another part of the
    // same MultiPolygon, must not add a duplicate history entry
    if (fragments[id]?.get("nodeId") === String(nodeId)) {
      return;
    }
    if (!fragments[id]) {
      fragments[id] = new URLSearchParams();
      fragments[id].set("id", id);
    }
    fragments[id].set("nodeId", nodeId);
    const nodeData = self.nodeLinkIndex[nodeId];
    this.updateUrlFragments(fragments, nodeData);
  }

  /**
   * Remove the URL fragment for the given action id, or just one URLSearchParams
   * key inside that fragment.
   *
   * @param {string} id        The bookmarkable action id (e.g. "geoMap").
   * @param {string} [paramName] If provided, only this query-param is removed
   *   from the fragment. If omitted, the whole fragment for the id is dropped.
   * @param {boolean} [preserveFragment] If true, keep a bare id-only fragment
   *   after removing paramName.
   * @param {boolean} [replace=true] - Whether to use replaceState (true) or
   *   pushState (false) when updating the URL.
   */
  removeUrlFragment(id, paramName = null, preserveFragment = false, replace = true) {
    const fragments = this.parseUrlFragments();
    if (!fragments[id]) {
      return;
    }
    if (paramName) {
      fragments[id].delete(paramName);
      // Remove the entire fragment if only the bare action id remains,
      // unless preserveFragment is enabled. Some consumers (e.g. indoor
      // overlays) use the fragment itself as meaningful UI state even
      // without additional params like nodeId.
      const remainingKeys = Array.from(fragments[id].keys()).filter((k) => k !== "id");
      if (!preserveFragment && remainingKeys.length === 0) {
        delete fragments[id];
      }
    } else {
      delete fragments[id];
    }
    const state = {id};
    this.updateUrlFragments(fragments, state, replace);
  }

  /**
   * Zooms in again when viewport nodes cluster the restored node.
   *
   * @param {Object} self  NetJSONGraph instance
   */
  keepRestoredNodeUnclustered(self) {
    const view = self.restoredView;
    if (!view || !self.leaflet) {
      return;
    }
    const node = this.findNode(self, view.nodeId);
    if (!node || !this.isClustered(self.clusters || [], node.id)) {
      return;
    }
    const unclusteredZoom = this.getUnclusteredZoom(self, node, this.getNextZoom(self));
    if (unclusteredZoom > self.leaflet.getZoom()) {
      // The node may have moved since it was restored
      const {lat, lng} = node._origLocation || this.getNodeLocation(node);
      this.moveForRestoredNode(self, () =>
        self.leaflet.setView([lat, lng], unclusteredZoom),
      );
    }
  }

  /**
   * The first zoom level of the grid above the current zoom.
   *
   * @param {Object} self  NetJSONGraph instance
   * @returns {number}
   */
  getNextZoom(self) {
    const zoom = self.leaflet.getZoom();
    const snap = getZoomSnap(self);
    if (!snap) {
      return zoom + 1;
    }
    // Also from an off-grid zoom, e.g. a fractional minZoom
    return (Math.floor(zoom / snap + 1e-6) + 1) * snap;
  }

  /**
   * Moves the map without forgetting the restored view.
   *
   * @param {Object}   self  NetJSONGraph instance
   * @param {Function} move  Moves the map
   */
  moveForRestoredNode(self, move) {
    self.movingForRestoredNode = true;
    try {
      move();
    } finally {
      self.movingForRestoredNode = false;
    }
  }

  /**
   * The lowest zoom level, from the given one, at which the node is not in a
   * cluster. At the clustering cutoff nothing is clustered.
   *
   * @param {Object} self      NetJSONGraph instance
   * @param {Object} node      Node to show
   * @param {number} fromZoom  Lowest zoom level to return
   * @returns {number}
   */
  getUnclusteredZoom(self, node, fromZoom) {
    const {clustering, clusteringThreshold} = self.config;
    const cutoff = this.getClusteringCutoff(self);
    const allNodes = self.data?.nodes || [];
    if (
      !clustering ||
      clusteringThreshold >= allNodes.length ||
      !Number.isFinite(cutoff)
    ) {
      return fromZoom;
    }
    const nodes = allNodes.filter(isClusterable);
    // setView rounds the zoom to the zoomSnap of the map, or to whole levels
    // in browsers without 3D support
    const zoomSnap = getZoomSnap(self);
    const minZoom = self.leaflet.getMinZoom();
    const limit = (zoom) =>
      Math.max(minZoom, zoomSnap ? Math.round(zoom / zoomSnap) * zoomSnap : zoom);
    // Below a fractional minZoom, Leaflet limits the zoom twice, e.g. 3 to 4
    const startZoom = limit(limit(fromZoom));
    const step = zoomSnap || 1;
    // The tolerance keeps a cutoff on the grid despite rounding errors
    let snappedCutoff = zoomSnap
      ? Math.ceil(cutoff / zoomSnap - 1e-6) * zoomSnap
      : cutoff;
    // A cutoff just above a level of the grid is not rounded down to it
    if (snappedCutoff < cutoff - 1e-9) {
      snappedCutoff += zoomSnap;
    }
    // A custom makeCluster may group differently, nothing is clustered at the cutoff
    if (
      self.utils?.makeCluster &&
      self.utils.makeCluster !== NetJSONGraphUtil.prototype.makeCluster
    ) {
      return Math.max(startZoom, snappedCutoff);
    }
    const isClusteredAt = (zoom) => {
      // makeCluster moves the drawn location, the original one is clustered
      const points = nodes.map((n) => {
        const loc = n._origLocation || this.getNodeLocation(n);
        if (!loc || loc.lat === undefined || loc.lng === undefined) {
          return {x: NaN, y: NaN};
        }
        return self.leaflet.project([loc.lat, loc.lng], zoom).round();
      });
      const {locationGroups} = groupNearbyNodes(self.config, nodes, points);
      return Array.from(locationGroups.values()).some((groups) =>
        Array.from(groups.values()).some(
          (group) =>
            group.length > 1 && group.some((n) => String(n.id) === String(node.id)),
        ),
      );
    };
    // Nodes are grouped in order, so a node alone at the start zoom may be
    // clustered at a higher one: it is not zoomed further
    if (startZoom < cutoff && !isClusteredAt(startZoom)) {
      return startZoom;
    }
    // Zooming in moves nodes apart, so the zoom levels above are binary searched.
    const base = zoomSnap ? Math.floor(startZoom / zoomSnap) * zoomSnap : startZoom;
    let low = 1;
    let high = Math.ceil((cutoff - base) / step);
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (isClusteredAt(base + middle * step)) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    const zoom = base + low * step;
    if (zoom < cutoff) {
      return zoom;
    }
    // Rounded up, so that the zoom applied is not below the cutoff
    return Math.max(startZoom, snappedCutoff);
  }

  /**
   * Open the element selected in the URL.
   *
   * @param {Object}  self         NetJSONGraph instance
   * @param {boolean} fromHistory  Whether the user went back or forward in
   *   the history: the view, which the user has chosen, is then kept when the
   *   element is shown in it.
   */
  applyUrlFragmentState(self, fromHistory = false) {
    // Browser navigation supersedes any point popup queued by an earlier click.
    self.popupSelection = null;
    // Set below when the node is shown
    self.restoredView = null;
    if (!self.config.bookmarkableActions.enabled) {
      return;
    }
    const {id} = self.config.bookmarkableActions;
    const fragments = self.utils.parseUrlFragments();
    const fragmentParams = fragments[id] && fragments[id].get ? fragments[id] : null;
    const nodeId =
      fragmentParams && fragmentParams.get ? fragmentParams.get("nodeId") : undefined;
    // nodeLinkIndex may hold removed or outdated nodes
    const isNode = Boolean(nodeId) && !nodeId.includes("~");
    const dataNode = isNode ? self.utils.findNode(self, nodeId) : undefined;
    if (
      !nodeId ||
      !self.nodeLinkIndex ||
      self.nodeLinkIndex[nodeId] == null ||
      (isNode && self.data?.nodes && !dataNode)
    ) {
      // Nothing to restore, close any open popup
      if (self.leaflet && self.leaflet.currentPopup) {
        self.leaflet.currentPopup.remove();
      }
      return;
    }
    const [source, target] = nodeId.split("~");
    const node = dataNode || self.nodeLinkIndex[nodeId];
    const nodeType =
      (self.config.graphConfig &&
        self.config.graphConfig.series &&
        self.config.graphConfig.series.type) ||
      (self.config.mapOptions &&
        self.config.mapOptions.nodeConfig &&
        self.config.mapOptions.nodeConfig.type);
    const location = node?._origLocation || self.utils.getNodeLocation(node);
    // Center the map view when returning from a bookmark.
    // We only do this when:
    // - zoomOnRestore is enabled,
    // - the selected element is a node (target == null; Leaflet cannot center links),
    // - and the node type corresponds to a Leaflet-mapped element (scatter/effectScatter).
    // Currently, there’s no way to center the view on a link element in the graph or map.
    if (
      self.config.bookmarkableActions.zoomOnRestore &&
      ["scatter", "effectScatter"].includes(nodeType) &&
      target == null &&
      location != null
    ) {
      const center = [location.lat, location.lng];
      if (self.leaflet) {
        if (fromHistory && !self.utils.isClustered(self.clusters || [], node.id)) {
          // The element is drawn at the current zoom, show it without zooming
          // Remembered even without a move, its popup may auto-pan
          self.restoredView = {nodeId: node.id};
          if (!self.leaflet.getBounds().contains(center)) {
            // Not animated, the popup would stop the pan
            self.utils.moveForRestoredNode(self, () =>
              self.leaflet.panTo(center, {animate: false}),
            );
          }
        } else {
          // Zoom in only as much as needed to show the element out of clusters
          const fromZoom = fromHistory
            ? self.utils.getNextZoom(self)
            : (self.config.bookmarkableActions.zoomLevel ??
              self.config.showMapLabelsAtZoom);
          self.restoredView = {nodeId: node.id};
          self.utils.moveForRestoredNode(self, () =>
            self.leaflet.setView(
              center,
              self.utils.getUnclusteredZoom(self, node, fromZoom),
            ),
          );
        }
      }
    }
    if (target == null && self.config.mapOptions?.nodePopup?.show) {
      self.gui.loadNodePopup(node);
    }
    if (typeof self.config.onClickElement === "function") {
      const feature =
        isPolygon(node) &&
        // eslint-disable-next-line no-underscore-dangle
        self.originalGeoJSON?.features[node.properties._featureIndex];
      // The node may be left from data that has been replaced since, its index
      // then points to another feature
      if (feature && self.polygonNodes?.get(feature)?.id === node.id) {
        self.config.onClickElement.call(self, "Feature", {...feature.properties});
      } else {
        self.config.onClickElement.call(self, source && target ? "link" : "node", node);
      }
    }
  }

  /**
   * Hide the open popup while its node is inside one of the given clusters,
   * and show it again once the node is drawn on its own.
   *
   * The popup is not closed: its node stays selected and in the URL.
   *
   * @param {Object} self      NetJSONGraph instance
   * @param {Array}  clusters  Clusters currently displayed on the map
   */
  updateClusteredPopup(self, clusters = []) {
    const popup = self.leaflet?.currentPopup;
    const element = popup?.getElement?.();
    if (!element || popup.nodeId == null) {
      return;
    }
    const node = this.findNode(self, popup.nodeId);
    if (!node) {
      popup.remove();
      return;
    }
    const hidden = this.isClustered(clusters, popup.nodeId);
    const wasHidden = element.style.display === "none";
    element.style.display = hidden ? "none" : "";
    if (!hidden) {
      // Moving the popup must not pan the map after the zoom of the user
      popup.options.autoPan = false;
      // makeCluster may have moved the marker since the popup was opened
      const location = this.getNodeLocation(node);
      if (location && !isPolygon(node)) {
        popup.setLatLng(location);
      }
      // Content set while hidden was measured at size 0
      if (wasHidden) {
        // eslint-disable-next-line no-underscore-dangle
        popup._updateLayout();
        // eslint-disable-next-line no-underscore-dangle
        popup._updatePosition();
      }
    }
    // A hidden popup must not move the map to fit itself
    popup.options.autoPan = !hidden && popup.configAutoPan;
    // The tooltip and labels of the map are hidden only while the popup is shown
    self.utils.setTooltipVisibility(self, hidden);
    self.utils.updateLabelVisibility(self, hidden);
  }

  /**
   * Whether the node is inside one of the given clusters.
   *
   * @param {Array}         clusters  Clusters currently displayed on the map
   * @param {string|number} nodeId    ID of the node
   * @returns {boolean}
   */
  isClustered(clusters, nodeId) {
    return clusters.some((cluster) =>
      cluster.childNodes.some((node) => String(node.id) === String(nodeId)),
    );
  }

  /**
   * The node of the data with the given id.
   *
   * @param {Object}        self  NetJSONGraph instance
   * @param {string|number} id    ID of the node
   * @returns {Object|undefined}
   */
  findNode(self, id) {
    return self.data?.nodes?.find((n) => String(n.id) === String(id));
  }

  /**
   * The location of a node, as the map draws it.
   *
   * @param {Object} node
   * @returns {{lat: number, lng: number}|undefined}
   */
  getNodeLocation(node) {
    return node?.properties?.location || node?.location;
  }

  /**
   * The zoom level from which nothing is clustered: disableClusteringAtLevel,
   * or the max zoom of the map when it is lower, so that nodes which share a
   * location can still be told apart.
   *
   * @param {Object} self  NetJSONGraph instance
   * @returns {number}
   */
  getClusteringCutoff(self) {
    const snap = getZoomSnap(self);
    const steps = snap ? self.config.disableClusteringAtLevel / snap : NaN;
    const disableAt =
      Math.abs(steps - Math.round(steps)) < 1e-9
        ? Math.round(steps) * snap
        : self.config.disableClusteringAtLevel;
    const maxZoom = self.leaflet?.getMaxZoom?.();
    if (!Number.isFinite(maxZoom)) {
      return disableAt;
    }
    const reachable = snap
      ? Math.min(maxZoom, Math.round(maxZoom / snap) * snap)
      : maxZoom;
    return Math.min(disableAt, reachable);
  }

  setupHashChangeHandler(self) {
    // Avoid duplicate listeners per instance
    if (self._popstateHandler) {
      window.removeEventListener("popstate", self._popstateHandler);
    }
    self._popstateHandler = (event) => {
      this.applyUrlFragmentState(self, true);
      if (event && event._fragmentchangePending) {
        return;
      }
      if (event) {
        event._fragmentchangePending = true;
      }
      queueMicrotask(() => {
        const hash = window.location.hash.replace(/^#/, "");
        const fragments = this.parseUrlFragments();
        window.dispatchEvent(
          new CustomEvent("fragmentchange", {
            detail: {source: "popstate", fragments, state: null, hash},
          }),
        );
      });
    };
    window.addEventListener("popstate", self._popstateHandler);
    return () => {
      window.removeEventListener("popstate", self._popstateHandler);
      self._popstateHandler = null;
    };
  }

  moveNodeInRealTime(id, newLocation) {
    if (!this.echarts || typeof this.echarts.getOption !== "function") {
      console.warn("moveNodeInRealTime: ECharts instance not ready");
      return;
    }
    const options = this.echarts.getOption();
    if (!options || !Array.isArray(options.series)) {
      console.warn("moveNodeInRealTime: No series data available");
      return;
    }
    const series = options.series.find(
      (s) => s.type === "scatter" || s.type === "effectScatter",
    );
    if (!series) {
      console.warn(`moveNodeInRealTime: No scatter series found`);
      return;
    }
    const dataIndex = series.data.findIndex((d) => d.node.id === id);
    if (dataIndex === -1) {
      console.warn(`moveNodeInRealTime: Node with id "${id}" not found`);
      return;
    }
    const entry = series.data[dataIndex];
    const {node} = entry;
    // A copy, clustering changes the location in place
    const location = {lat: newLocation.lat, lng: newLocation.lng};
    node.location = location;
    if (!node.properties) {
      console.warn(`moveNodeInRealTime: Node properties not found`);
      return;
    }
    node.properties.location = location;
    entry.value = [location.lng, location.lat];
    // After overrideData, self.data holds other node objects than nodeLinkIndex,
    // redraws and clustering read the location from self.data
    const dataNode = this.data?.nodes?.find((n) => n.id === id);
    if (dataNode) {
      dataNode.location = location;
      if (dataNode.properties) {
        dataNode.properties.location = location;
      }
      delete dataNode._origLocation;
    }
    this.nodeLinkIndex[id].location = location;
    if (!this.nodeLinkIndex[id].properties) {
      return;
    }
    this.nodeLinkIndex[id].properties.location = location;
    this.echarts.setOption({
      series: options.series,
    });
  }

  updateLabelVisibility(self, show) {
    if (!self.echarts || typeof self.echarts.setOption !== "function") {
      console.warn("updateLabelVisibility: ECharts instance not ready");
      return;
    }
    const showLabel =
      show &&
      self.config.showMapLabelsAtZoom !== false &&
      self.leaflet.getZoom() >= self.config.showMapLabelsAtZoom;
    // Use ECharts' resolved tooltip state because media rules are applied there.
    // Tooltip can be returned as either an object or an array.
    const tooltipOption = self.echarts.getOption?.()?.tooltip;
    const tooltipShow = Array.isArray(tooltipOption)
      ? tooltipOption[0]?.show
      : tooltipOption?.show;
    const tooltipEnabled = tooltipShow === true;
    // Hover labels ignore the zoom threshold, but respect explicit disable and popups.
    const showHoverLabel =
      show && self.config.showMapLabelsAtZoom !== false && !tooltipEnabled;
    self.echarts.setOption({
      series: [
        {
          id: "geo-map",
          label: {
            show: showLabel,
            silent: true,
          },
          emphasis: {
            label: {
              show: showHoverLabel,
            },
          },
        },
      ],
    });
  }

  /**
   * Hide/show the rendered ECharts tooltip without changing user tooltip config.
   */
  setTooltipVisibility(self, visible) {
    if (!self.el) {
      return;
    }
    self.el.classList.toggle("njg-hide-tooltip", !visible);
  }
}

export default NetJSONGraphUtil;
