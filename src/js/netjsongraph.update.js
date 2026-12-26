import NetJSONGraphUtil from "./netjsongraph.util";

/**
 * @class
 * NetJSONGraphUpdate - Data update and dynamic modification utilities.
 *
 * Main Responsibilities:
 * - Handles incremental data loading and real-time updates
 * - Implements search and filtering capabilities
 * - Manages data synchronization and state consistency
 * - Provides efficient updates without full re-rendering
 */
class NetJSONGraphUpdate extends NetJSONGraphUtil {
  /**
   * @function
   * @name searchElements
   * Add search function for new data.
   *
   * @param  {string}         url      listen url
   *
   * @this   {object}         NetJSONGraph object
   *
   * @return {function}       searchFunc
   */

  searchElements(url) {
    const self = this;
    const searchHistory = {
      "": {
        data: {...self.data},
        param: [...self.JSONParam],
      },
    };

    window.history.pushState({searchValue: ""}, "");

    window.onpopstate = (event) => {
      if (searchHistory[event.state.searchValue]) {
        self.utils.JSONDataUpdate.call(
          self,
          searchHistory[event.state.searchValue].data,
        ).then(() => {
          self.JSONParam = searchHistory[event.state.searchValue].param;
        });
      } else {
        self.utils.JSONDataUpdate.call(self, url + event.state.searchValue);
      }
    };

    // eslint-disable-next-line consistent-return
    return function searchFunc(key, override = true, isRaw = true) {
      const searchValue = key.trim();

      if (
        !window.history.state ||
        (window.history.state && window.history.state.searchValue !== searchValue)
      ) {
        window.history.pushState({searchValue}, "");
        return self.utils.JSONDataUpdate.call(
          self,
          url + searchValue,
          override,
          isRaw,
        ).then(() => {
          searchHistory[searchValue] = {
            data: {...self.data},
            param: [...self.JSONParam],
          };
        });
      }
    };
  }

  /**
   * @function
   * @name JSONDataUpdate
   * Callback function executed when data update. Update Information and view.
   *
   * @param  {object|string}  Data     JSON data or url.
   * @param  {boolean}        override If old data needs to be overridden? Defaults to true. (Attention: Only 'map' render can set it `false`!)
   * @param  {boolean}        isRaw    If the data needs to be processed with the configuration? Defaults to true.
   *
   * @this   {object}         NetJSONGraph object
   *
   * @returns {object}        promise
   */

  JSONDataUpdate(Data, override = true, isRaw = true) {
    const self = this;
    self.config.onUpdate.call(self);

    return self.utils.paginatedDataParse
      .call(self, Data)
      .then((JSONData) => {
        function update(processedData = JSONData) {
          // Apply the Worker-processed data; fall back to the parsed
          // JSONData when there is no Worker response.
          const dataToApply = processedData || JSONData;

          if (override) {
            self.JSONParam = [Data];
            self.utils.overrideData(dataToApply, self);
          }
          // append data.
          else {
            self.JSONParam.push(Data);
            if (self.config.render === self.utils.mapRender) {
              self.utils.appendData(dataToApply, self);
            } else {
              self.utils.addData(dataToApply, self);
            }
          }
          // update metadata
          if (self.utils.isNetJSON(self.data)) {
            self.utils.updateMetadata.call(self);
          }
        }
        if (isRaw) {
          if (self.utils.isNetJSON(self.data)) {
            self.config.prepareData.call(self, JSONData);
          }

          if (self.config.dealDataByWorker) {
            self.utils.dealDataByWorker.call(
              self,
              JSONData,
              self.config.dealDataByWorker,
              update,
              override,
            );
          } else {
            update();
          }
        } else {
          update();
        }

        return JSONData;
      })
      .catch((error) => {
        console.error(error);
      });
  }

  /**
   * @function
   * @name dealDataByWorker
   * Deal JSONData by WebWorker.
   *
   * Validates Worker response and handles both callback and no-callback cases.
   * Builds nodeLinkIndex from the canonicalized response before the callback runs;
   * addData/appendData re-synchronize the index after merging the data.
   *
   * @param  {object}    JSONData     NetJSONData (sent to the Worker)
   * @param  {string}    workerFile   Worker script URL
   * @param  {function}  callback     Callback to invoke with the Worker-processed data. If
   *                                  provided, callback(processedData) is called with the
   *                                  Worker response (its nodes/links); the callback is
   *                                  responsible for applying it to the graph. If not
   *                                  provided, the response is applied directly.
   * @param  {boolean}   override     Whether to replace all data (true) or append (false). Defaults to true.
   *
   * @this   {object}    self        NetJSONGraph object
   *
   */

  dealDataByWorker(JSONData, workerFile, callback, override = true) {
    const worker = new Worker(workerFile);
    const self = this;

    let workerPayload = JSONData;
    const retainedStubIds = new Set();
    if (
      !override &&
      this.data &&
      Array.isArray(this.data.nodes) &&
      JSONData &&
      Array.isArray(JSONData.nodes)
    ) {
      const incomingIds = new Set(JSONData.nodes.map((node) => node && node.id));
      const retainedStubs = this.data.nodes
        .filter((node) => node && node.id != null && !incomingIds.has(node.id))
        .map((node) => {
          retainedStubIds.add(node.id);
          return {id: node.id};
        });
      if (retainedStubs.length) {
        workerPayload = {
          ...JSONData,
          nodes: retainedStubs.concat(JSONData.nodes),
        };
      }
    }

    worker.postMessage(workerPayload);

    worker.addEventListener("error", (e) => {
      console.error(e);
      console.error("Error in dealing JSONData!");
    });

    worker.addEventListener("message", (e) => {
      // Validate Worker response has required structure
      if (!e.data || typeof e.data !== "object") {
        // Primitive response (e.g., "done", true, etc.): preserve callback & index
        if (callback) {
          callback();
        } else if (self.utils.isNetJSON(self.data)) {
          // No callback: for non-object acknowledgement, preserve existing behavior
          self.utils.updateMetadata.call(self);
        }
        return;
      }

      // If response doesn't have nodes/links arrays, it's not NetJSON
      // Preserve callback behavior without indexing
      if (!Array.isArray(e.data.nodes) || !Array.isArray(e.data.links)) {
        if (callback) {
          callback();
        } else if (self.utils.isNetJSON(self.data)) {
          // No callback: for non-NetJSON acknowledgement, preserve existing behavior
          // Don't apply it as graph data
          self.utils.updateMetadata.call(self);
        }
        return;
      }

      // Reject malformed entries before modifying the existing index.
      const hasValidNodes = e.data.nodes.every(
        (node) => node && typeof node === "object" && node.id != null,
      );
      const hasValidLinks = e.data.links.every(
        (link) =>
          link &&
          typeof link === "object" &&
          link.source != null &&
          link.target != null,
      );

      if (!hasValidNodes || !hasValidLinks) {
        console.error(
          "Malformed Worker response received during graph update; falling back.",
        );
        if (callback) {
          callback();
        } else if (self.utils.isNetJSON(self.data)) {
          self.utils.updateMetadata.call(self);
        }
        return;
      }

      // Worker returned valid NetJSON response; remove retained stubs before applying
      const filteredNodes =
        !override && retainedStubIds.size
          ? e.data.nodes.filter((node) => !retainedStubIds.has(node.id))
          : e.data.nodes;
      const retainedStubKeys =
        !override && retainedStubIds.size
          ? new Set(Array.from(retainedStubIds, String))
          : null;
      const filteredFlatNodes =
        retainedStubKeys && e.data.flatNodes && typeof e.data.flatNodes === "object"
          ? Object.fromEntries(
              Object.entries(e.data.flatNodes).filter(
                ([key]) => !retainedStubKeys.has(key),
              ),
            )
          : e.data.flatNodes;
      const processedData =
        !override && retainedStubIds.size
          ? {
              ...e.data,
              nodes: filteredNodes,
              ...(filteredFlatNodes !== undefined
                ? {flatNodes: filteredFlatNodes}
                : {}),
            }
          : e.data;

      // Clear index in replacement mode; initialize if needed in append mode
      if (override) {
        self.nodeLinkIndex = {};
      } else if (!self.nodeLinkIndex) {
        self.nodeLinkIndex = {};
      }

      const nodeSet = new Set();
      const existingNodeInterfaces = new Map();
      const normalizeInterfaceKey = (value) =>
        value === undefined || value === null ? "" : String(value);

      // Include existing nodes and their interface addresses in append mode.
      if (!override && self.data && self.data.nodes) {
        self.data.nodes.forEach((node) => {
          nodeSet.add(node.id);
          (node.local_addresses || []).forEach((address) => {
            const key = normalizeInterfaceKey(address);
            if (key !== "" && !existingNodeInterfaces.has(key)) {
              existingNodeInterfaces.set(key, node.id);
            }
          });
        });
      }

      // Add processed incoming nodes to the set and index
      // In append mode: preserve existing entries (don't overwrite)
      // In replacement mode: add all incoming nodes
      processedData.nodes.forEach((node) => {
        nodeSet.add(node.id);
        if (
          override ||
          !Object.prototype.hasOwnProperty.call(self.nodeLinkIndex, node.id)
        ) {
          self.nodeLinkIndex[node.id] = node;
        }
      });

      // Filter links: only keep links where both source and target exist in nodeSet
      // Populate canonical link keys in the index
      const validLinks = [];
      const seenLinkKeys = new Set();

      if (!override && self.data && Array.isArray(self.data.links)) {
        self.data.links.forEach((link) => {
          seenLinkKeys.add(JSON.stringify([link.source, link.target]));
        });
      }

      processedData.links.forEach((link) => {
        const sourceKey = normalizeInterfaceKey(link.source);
        if (!nodeSet.has(link.source) && existingNodeInterfaces.has(sourceKey)) {
          link.source = existingNodeInterfaces.get(sourceKey);
        }
        const targetKey = normalizeInterfaceKey(link.target);
        if (!nodeSet.has(link.target) && existingNodeInterfaces.has(targetKey)) {
          link.target = existingNodeInterfaces.get(targetKey);
        }

        if (nodeSet.has(link.source) && nodeSet.has(link.target)) {
          if (link.source !== link.target) {
            const linkKey = JSON.stringify([link.source, link.target]);
            const key = `${link.source}~${link.target}`;
            if (!seenLinkKeys.has(linkKey)) {
              seenLinkKeys.add(linkKey);
              self.nodeLinkIndex[key] = link;
              validLinks.push(link);
            }
          }
        } else {
          // Warn on missing source or target nodes
          const missing = [];
          if (!nodeSet.has(link.source)) {
            missing.push(link.source);
          }
          if (!nodeSet.has(link.target)) {
            missing.push(link.target);
          }
          console.warn(
            `Link with missing node(s) filtered out: ${missing.join(", ")} not found in nodes`,
          );
        }
      });
      processedData.links = validLinks;

      // The index built above references the Worker response objects. In append
      // mode, addData/appendData re-synchronize it with the retained graph
      // objects after merging, so the final index matches self.data.
      if (callback) {
        callback(processedData);
      } else {
        // No callback: apply processed data directly based on mode
        if (override) {
          // Replacement mode
          self.utils.overrideData(processedData, self);
        } else if (self.config.render === self.utils.mapRender) {
          // Append mode: use appropriate append method (map rendering)
          self.utils.appendData(processedData, self);
        } else {
          // Append mode: use appropriate append method (other rendering)
          self.utils.addData(processedData, self);
        }
        // Preserve metadata updates
        if (self.utils.isNetJSON(self.data)) {
          self.utils.updateMetadata.call(self);
        }
      }
    });
  }

  /**
   * @function
   * @name overrideData
   * Override old data and render.
   *
   * @param  {object}         JSONData   Data
   * @param  {object}         self      NetJSONGraph object
   *
   */
  overrideData(JSONData, self) {
    self.data = JSONData;
    if (!self.utils.isNetJSON(self.data)) {
      self.leaflet.geoJSON.removeFrom(self.leaflet);
    }
    self.utils.render();
    self.config.afterUpdate.call(self);
  }
}

export default NetJSONGraphUpdate;
