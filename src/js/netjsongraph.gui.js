/**
 * @class
 * NetJSONGraphGUI - User interface components and controls management.
 *
 * Main Responsibilities:
 * - Creates DOM elements for controls and information panels
 * - Manages metadata display and node/link details
 * - Handles UI interactions and event binding
 * - Maintains responsive design and accessibility
 */
class NetJSONGraphGUI {
  constructor(_this) {
    this.self = _this;
    this.renderModeSelector = null;
    this.controls = null;
    this.sideBar = null;
    this.metaInfoContainer = null;
    this.nodeLinkInfoContainer = null;
  }

  createControls() {
    const controls = document.createElement("div");
    controls.setAttribute("class", "njg-controls");
    this.self.el.appendChild(controls);
    return controls;
  }

  createRenderModeSelector() {
    const selectIconContainer = document.createElement("div");
    const iconEye = document.createElement("span");
    iconEye.setAttribute("class", "iconfont icon-eye");
    selectIconContainer.setAttribute("class", "njg-selectIcon");
    selectIconContainer.appendChild(iconEye);
    this.controls.appendChild(selectIconContainer);
    return selectIconContainer;
  }

  createSideBar() {
    const sideBar = document.createElement("div");
    sideBar.setAttribute("class", "njg-sideBar");
    sideBar.classList.add("hidden");
    const button = document.createElement("button");
    sideBar.appendChild(button);
    button.classList.add("sideBarHandle");
    button.onclick = () => {
      sideBar.classList.toggle("hidden");
      const metaInfo = document.querySelector(".njg-metaInfoContainer");
      if (
        (this.self.config.showMetaOnNarrowScreens || this.self.el.clientWidth > 850) &&
        metaInfo
      ) {
        metaInfo.style.display = "flex";
      }
    };
    this.self.el.appendChild(sideBar);
    return sideBar;
  }

  hideInfoOnNarrowScreen() {
    if (!this.self.config.showMetaOnNarrowScreens && this.self.el.clientWidth < 850) {
      this.metaInfoContainer.style.display = "none";
    }

    if (
      this.metaInfoContainer.style.display === "none" &&
      this.nodeLinkInfoContainer.style.display === "none"
    ) {
      this.sideBar.classList.add("hidden");
    }
  }

  createMetaInfoContainer() {
    const metaInfoContainer = document.createElement("div");
    const header = document.createElement("h2");
    const metadataContainer = document.createElement("div");

    metadataContainer.classList.add("njg-metaData");
    metaInfoContainer.classList.add("njg-metaInfoContainer");
    const closeButton = document.createElement("span");
    closeButton.classList.add("njg-closeButton");
    header.textContent = "Info";
    closeButton.textContent = " \u2715";
    header.appendChild(closeButton);
    metaInfoContainer.appendChild(header);
    metaInfoContainer.appendChild(metadataContainer);
    this.metaInfoContainer = metaInfoContainer;
    this.sideBar.appendChild(metaInfoContainer);
    this.nodeLinkInfoContainer = this.createNodeLinkInfoContainer();
    this.hideInfoOnNarrowScreen();
    window.addEventListener("resize", this.hideInfoOnNarrowScreen.bind(this));

    closeButton.onclick = () => {
      this.metaInfoContainer.style.display = "none";
      if (this.nodeLinkInfoContainer.style.display === "none") {
        this.sideBar.classList.add("hidden");
      }
    };

    return metaInfoContainer;
  }

  createNodeLinkInfoContainer() {
    const nodeLinkInfoContainer = document.createElement("div");
    nodeLinkInfoContainer.classList.add("njg-nodeLinkInfoContainer");
    nodeLinkInfoContainer.style.display = "none";
    this.sideBar.appendChild(nodeLinkInfoContainer);
    return nodeLinkInfoContainer;
  }

  getNodeLinkInfo(type, data) {
    const nodeLinkInfoChildren = document.querySelectorAll(".njg-infoContainer");
    const headerInfoChildren = document.querySelectorAll(".njg-headerContainer");
    for (let i = 0; i < nodeLinkInfoChildren.length; i += 1) {
      nodeLinkInfoChildren[i].remove();
    }

    for (let i = 0; i < headerInfoChildren.length; i += 1) {
      headerInfoChildren[i].remove();
    }

    const headerContainer = document.createElement("div");
    const infoContainer = document.createElement("div");
    const header = document.createElement("h2");
    const closeButton = document.createElement("span");

    infoContainer.classList.add("njg-infoContainer");
    headerContainer.classList.add("njg-headerContainer");
    closeButton.classList.add("njg-closeButton");
    this.nodeLinkInfoContainer.style.display = "flex";
    header.textContent = `${type} Info`;
    closeButton.textContent = " \u2715";

    // Key label normalization to improve readability
    const formatKeyLabel = (k) => {
      if (k === "clients") {
        return "Clients";
      }
      if (/^clients\s*\[\d+\]$/i.test(k)) {
        return k.replace(/^clients/i, "Client");
      }
      if (k === "localAddresses") {
        return "Local Addresses";
      }
      return k.replace(/_/g, " ");
    };

    // Recursive renderer for nested objects/arrays so every detail is visible
    const renderEntry = (parent, key, val, depth = 0) => {
      // Hide undefined/null and empty strings (except "0")
      if (
        val === undefined ||
        val === null ||
        (typeof val === "string" &&
          (val.trim() === "" || /^(undefined|null)$/i.test(val.trim())) &&
          val !== "0")
      ) {
        return;
      }

      // Handle arrays
      if (Array.isArray(val)) {
        if (val.length === 0) {
          const item = document.createElement("div");
          item.classList.add("njg-infoItems");
          item.style.paddingLeft = `${depth * 12}px`;
          const k = document.createElement("span");
          k.setAttribute("class", "njg-keyLabel");
          const v = document.createElement("span");
          v.setAttribute("class", "njg-valueLabel");
          k.textContent = formatKeyLabel(key);
          v.textContent = "[]";
          item.appendChild(k);
          item.appendChild(v);
          parent.appendChild(item);
          return;
        }
        // If array of primitives, show as multiline
        if (val.every((x) => typeof x !== "object" || x === null)) {
          const item = document.createElement("div");
          item.classList.add("njg-infoItems");
          item.style.paddingLeft = `${depth * 12}px`;
          const k = document.createElement("span");
          k.setAttribute("class", "njg-keyLabel");
          const v = document.createElement("span");
          v.setAttribute("class", "njg-valueLabel");
          k.textContent = formatKeyLabel(key);
          v.textContent = val.map(String).join("\n");
          item.appendChild(k);
          item.appendChild(v);
          parent.appendChild(item);
          return;
        }
        // Otherwise, render each element recursively
        val.forEach((child, idx) => {
          renderEntry(parent, `${key} [${idx + 1}]`, child, depth);
        });
        return;
      }

      // Handle plain objects (including location)
      if (typeof val === "object") {
        // Special pretty-print for {lat,lng}
        if (
          key === "location" &&
          typeof val.lat === "number" &&
          typeof val.lng === "number"
        ) {
          const item = document.createElement("div");
          item.classList.add("njg-infoItems");
          item.style.paddingLeft = `${depth * 12}px`;
          const k = document.createElement("span");
          k.setAttribute("class", "njg-keyLabel");
          const v = document.createElement("span");
          v.setAttribute("class", "njg-valueLabel");
          k.textContent = "Location";
          v.textContent = `${Math.round(val.lat * 1000) / 1000}, ${
            Math.round(val.lng * 1000) / 1000
          }`;
          item.appendChild(k);
          item.appendChild(v);
          parent.appendChild(item);
          return;
        }

        // Header row for the object key
        const headerItem = document.createElement("div");
        headerItem.classList.add("njg-infoItems");
        headerItem.style.paddingLeft = `${depth * 12}px`;
        const hk = document.createElement("span");
        hk.setAttribute("class", "njg-keyLabel");
        const hv = document.createElement("span");
        hv.setAttribute("class", "njg-valueLabel");
        hk.textContent = formatKeyLabel(key);
        hv.textContent = "";
        headerItem.appendChild(hk);
        headerItem.appendChild(hv);
        parent.appendChild(headerItem);

        Object.keys(val).forEach((childKey) => {
          renderEntry(parent, childKey, val[childKey], depth + 1);
        });
        return;
      }

      // Primitive value
      const infoItems = document.createElement("div");
      infoItems.classList.add("njg-infoItems");
      infoItems.style.paddingLeft = `${depth * 12}px`;
      const keyLabel = document.createElement("span");
      keyLabel.setAttribute("class", "njg-keyLabel");
      const valueLabel = document.createElement("span");
      valueLabel.setAttribute("class", "njg-valueLabel");
      keyLabel.textContent = formatKeyLabel(key);
      valueLabel.textContent = String(val);
      infoItems.appendChild(keyLabel);
      infoItems.appendChild(valueLabel);
      parent.appendChild(infoItems);
    };

    Object.keys(data).forEach((key) => renderEntry(infoContainer, key, data[key], 0));
    headerContainer.appendChild(header);
    headerContainer.appendChild(closeButton);
    this.nodeLinkInfoContainer.appendChild(headerContainer);
    this.nodeLinkInfoContainer.appendChild(infoContainer);

    closeButton.onclick = () => {
      this.nodeLinkInfoContainer.style.display = "none";
      this.self.utils.clearHighlight.call(this.self);
      if (
        this.metaInfoContainer === null ||
        this.metaInfoContainer.style.display === "none"
      ) {
        this.sideBar.classList.add("hidden");
      }
    };
  }

  /**
   * Load and display a Leaflet popup for a node on the map.
   *
   * Resolves `mapOptions.nodePopup.content`:
   *   - if `null` → uses the built-in `createDefaultPopupContent`
   *   - if a function → calls it with `this` = the netjsongraph instance and
   *     awaits the result (the function may be async)
   *
   * Concurrency: only the latest invocation's result is rendered. Earlier
   * pending content promises are not cancelled; their resolved/rejected
   * values are discarded. Callers should not assume their content function's
   * return value reaches the screen.
   *
   * Failure handling:
   *   - if content building throws (sync or async), the URL fragment for the
   *     current bookmarkable action is cleared and no popup is opened
   *   - if `onOpen` throws after the popup is shown, the popup is removed
   *     and the URL fragment is cleared (via the popup's own remove handler)
   *
   * @param {Object} node - The node data containing location and properties.
   * @returns {Promise<void>}
   */
  async loadNodePopup(node) {
    const {self} = this;
    // A programmatic popup takes precedence over a queued point click.
    self.popupSelection = null;
    if (!self.leaflet) {
      console.error("Leaflet map not available. Cannot load popup.");
      return;
    }
    const nodeLocation = this.getNodeLocation(node);
    if (!nodeLocation) {
      console.error("Node location not available. Cannot load popup.");
      return;
    }
    if (self.data?.nodes && !self.utils.findNode(self, node?.id)) {
      console.error("Node not in the map data. Cannot load popup.");
      return;
    }
    const {bookmarkableActions: {id: bookmarkableActionId, preserveFragment} = {}} =
      self.config;
    const popupRequest = {};
    self.leaflet.currentPopupRequest = popupRequest;
    // Track whether tooltip/labels were already hidden by an open popup, so
    // we can restore them if replacement content generation fails.
    const hadOpenPopup = Boolean(self.leaflet.currentPopup);
    if (self.leaflet.currentPopup) {
      // Null out before remove() so the old popup's "remove" handler bails on
      // the currentPopup !== popup check. Otherwise it runs the user-close
      // cleanup path (tooltip/label restore + URL fragment removal), which on
      // popstate restoration of the same node ends up wiping the URL fragment
      // we just restored.
      const previousPopup = self.leaflet.currentPopup;
      self.leaflet.currentPopup = null;
      previousPopup.remove();
    }
    // Gives up this request without opening a popup
    const cancel = () => {
      if (String(self.restoredView?.nodeId) === String(node.id)) {
        self.restoredView = null;
      }
      const fragments = self.utils.parseUrlFragments();
      const fragment = fragments[bookmarkableActionId];
      const selectedId = fragment && fragment.get("nodeId");
      if (!selectedId || selectedId === String(node.id)) {
        self.utils.removeUrlFragment(bookmarkableActionId, "nodeId", preserveFragment);
      }
      self.leaflet.currentPopupRequest = null;
      // If we tore down a previous popup before content generation failed,
      // its remove handler was bypassed — restore tooltip/labels manually so
      // the map doesn't stay in popup-open visual state with no popup.
      if (hadOpenPopup) {
        self.utils.setTooltipVisibility(self, true);
        self.utils.updateLabelVisibility(self, true);
      }
    };
    let popupContent = self.config.mapOptions.nodePopup.content;
    if (popupContent == null) {
      popupContent = this.createDefaultPopupContent(node);
    } else if (typeof popupContent === "function") {
      try {
        // Matches the project-wide callback convention: callbacks receive the
        // netjsongraph instance as `this` and any context as positional args.
        popupContent = await popupContent.call(self, node);
      } catch (error) {
        if (self.leaflet.currentPopupRequest !== popupRequest) {
          return;
        }
        cancel();
        console.error("Failed to build node popup content:", error);
        return;
      }
    }
    if (self.leaflet.currentPopupRequest !== popupRequest) {
      return;
    }
    // The node may have left the data while its content was loading
    if (self.data?.nodes && !self.utils.findNode(self, node.id)) {
      cancel();
      return;
    }
    const popupConfigInput = self.config.mapOptions.nodePopup.config || {};
    const popupConfig = Object.fromEntries(
      Object.entries(popupConfigInput).filter(([, value]) => value != null),
    );

    // Leaflet does not limit its default popup width to the map container.
    // Leave room at the edges, but preserve an explicit caller-provided width.
    if (popupConfig.maxWidth == null) {
      popupConfig.maxWidth = Math.max(50, Math.min(300, self.leaflet.getSize().x - 20));
    }
    if (popupConfig.offset == null) {
      const {nodeSizeConfig, nodeEmphasisConfig} = self.utils.getNodeStyle(
        node,
        self.config,
        "map",
      );
      const fallbackSize = self.config.mapOptions.nodeConfig.nodeSize;
      // Match the map renderer's fallback for object-valued category sizes.
      const nodeSize =
        typeof nodeSizeConfig === "object" ? fallbackSize : nodeSizeConfig;
      const height = (size) => Number(Array.isArray(size) ? size[1] : size) || 0;
      const baseSize = Math.max(
        height(nodeSize) || 17,
        height(nodeEmphasisConfig.nodeSize),
      );
      const {scale} = self.config.mapOptions.nodeConfig.emphasis || {};
      // ECharts uses a default scale for true or unset values, and ignores
      // non-positive and non-finite scales.
      let ratio = 1;
      if (scale == null || scale === true) {
        ratio = Math.max(1.1, 6 / baseSize);
      } else if (Number.isFinite(scale) && scale > 0) {
        ratio = scale;
      }
      const markerSize = Math.max(baseSize, baseSize * ratio);
      // Leaflet cannot infer the size of an ECharts marker; leave room for the
      // marker and the popup tip so neither can intercept clicks on the node.
      popupConfig.offset = [0, -(markerSize / 2 + 10)];
    }
    const {closeOnClick = self.leaflet.options?.closePopupOnClick ?? true} =
      popupConfig;
    // Leaflet would also close it on clicks on clusters, mapRender closes it
    // on the other clicks on the map
    const popup = window.L.popup({
      ...popupConfig,
      closeOnClick: false,
    })
      .setLatLng(nodeLocation)
      .setContent(popupContent);
    popup.configCloseOnClick = closeOnClick;
    const popupNodeId = node && node.id != null ? String(node.id) : null;

    popup.on("remove", () => {
      if (self.leaflet.currentPopup !== popup) {
        return;
      }
      if (String(self.restoredView?.nodeId) === popupNodeId) {
        self.restoredView = null;
      }
      // Restore the chart's own tooltip (we hid it while the popup was open).
      self.utils.setTooltipVisibility(self, true);
      self.utils.updateLabelVisibility(self, true);
      self.utils.clearHighlight.call(self);
      if (
        self.config.bookmarkableActions &&
        self.config.bookmarkableActions.enabled &&
        popupNodeId
      ) {
        const fragments = self.utils.parseUrlFragments();
        const currentFragment = fragments[bookmarkableActionId];
        if (currentFragment && currentFragment.get("nodeId") === popupNodeId) {
          self.utils.removeUrlFragment(
            bookmarkableActionId,
            "nodeId",
            preserveFragment,
          );
        }
      }
      self.leaflet.currentPopup = null;
      if (self.leaflet.currentPopupRequest === popupRequest) {
        self.leaflet.currentPopupRequest = null;
      }
    });

    popup.nodeId = popupNodeId;
    // Leaflet pans to fit the popup while opening it, which must not happen
    // when the popup is hidden in a cluster, the autoPan of the config is kept
    popup.configAutoPan = popup.options.autoPan;
    popup.options.autoPan =
      popup.configAutoPan && !self.utils.isClustered(self.clusters || [], popupNodeId);
    self.leaflet.currentPopup = popup;
    popup.openOn(self.leaflet);
    // Hide tooltip and labels while the popup is open
    self.utils.setTooltipVisibility(self, false);
    self.utils.updateLabelVisibility(self, false);
    // The node may be in a cluster already, without a zoom which would hide
    // the popup, e.g. when the view is not changed to restore the node
    self.utils.updateClusteredPopup(self, self.clusters || []);

    const {onOpen} = self.config.mapOptions.nodePopup;
    if (typeof onOpen === "function") {
      try {
        onOpen.call(self);
      } catch (error) {
        // onOpen runs after the popup is already visible. If it throws we
        // roll back to a consistent state by removing the popup; the popup's
        // own remove handler clears the URL fragment when it still points
        // at the now-rolled-back node.
        if (self.leaflet.currentPopup) {
          self.leaflet.currentPopup.remove();
        }
        console.error("Failed to run popup onOpen callback:", error);
      }
    }
  }

  /**
   * Kept for 0.4.0 compatibility, see utils.getNodeLocation.
   *
   * @param {Object} node
   * @returns {{lat: number, lng: number}|undefined}
   */
  getNodeLocation(node) {
    return this.self.utils.getNodeLocation(node);
  }

  /**
   * Build the default popup body for a node: a `.default-popup` div with
   * `name`, `id`, `label`, and `location` rows (rendered only when present).
   * All values are written with `textContent`, so they are XSS-safe even if
   * the node fields contain user-controlled strings.
   *
   * Consumers may call this from a custom `mapOptions.nodePopup.content`
   * function and extend the returned element with additional UI.
   *
   * @param {Object} node
   * @returns {HTMLElement}
   */
  createDefaultPopupContent(node) {
    const popupContent = document.createElement("div");
    popupContent.classList.add("default-popup");
    const location = this.getNodeLocation(node);
    const lat = Number(location?.lat);
    const lng = Number(location?.lng);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    const fields = {
      name: node?.name,
      id: node?.id,
      label: node?.label,
      location: hasCoords ? `${lat.toFixed(8)}, ${lng.toFixed(8)}` : null,
    };
    Object.keys(fields).forEach((key) => {
      const value = fields[key];
      // Skip only null/undefined/empty-string; preserve falsy-but-valid
      // values like id: 0.
      if (value == null || value === "") {
        return;
      }
      const item = document.createElement("div");
      item.classList.add("njg-tooltip-item");
      const keyLabel = document.createElement("span");
      keyLabel.classList.add("njg-tooltip-key");
      keyLabel.textContent = key;
      const valueLabel = document.createElement("span");
      valueLabel.classList.add("njg-tooltip-value");
      valueLabel.textContent = String(value);
      item.appendChild(keyLabel);
      item.appendChild(valueLabel);
      popupContent.appendChild(item);
    });
    return popupContent;
  }

  init() {
    this.sideBar = this.createSideBar();
    if (this.self.config.switchMode) {
      this.controls = this.createControls();
      this.renderModeSelector = this.createRenderModeSelector();
    }
  }
}

export default NetJSONGraphGUI;
