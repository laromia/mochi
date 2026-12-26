const {
  app,
  BrowserWindow,
  dialog,
  session,
} = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

const apiUrl = "http://127.0.0.1:8000/openapi.json";
const backendPath = path.join(os.homedir(), "nexusai", "backend");
const pythonPath = path.join(backendPath, "venv", "bin", "python");

let nexusProcess = null;
let packagedServer = null;
const PACKAGED_APP_PORT = 4174;

async function isNexusRunning() {
  try {
    const response = await fetch(apiUrl);
    return response.ok;
  } catch {
    return false;
  }
}

async function startNexusAI() {
  if (await isNexusRunning()) {
    console.log("Using the NexusAI server already running.");
    return;
  }

  if (!fs.existsSync(pythonPath)) {
    throw new Error(`Couldn't find NexusAI Python at ${pythonPath}`);
  }

  let spawnError = null;

  nexusProcess = spawn(
    pythonPath,
    [
      "-m",
      "uvicorn",
      "app.main:app",
      "--host",
      "127.0.0.1",
      "--port",
      "8000",
    ],
    {
      cwd: backendPath,
      stdio: "ignore",
    }
  );

  nexusProcess.once("error", (error) => {
    spawnError = error;
  });

  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await isNexusRunning()) {
      console.log("NexusAI is ready.");
      return;
    }

    if (spawnError) {
      throw spawnError;
    }

    if (nexusProcess.exitCode !== null) {
      throw new Error("NexusAI stopped while starting.");
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error("NexusAI did not become ready within 30 seconds.");
}

function proxyApiRequest(request, response) {
  const requestUrl = new URL(
    request.url || "/",
    "http://127.0.0.1"
  );

  const headers = { ...request.headers };
  headers.host = "127.0.0.1:8000";
  delete headers.origin;
  delete headers.referer;

  const proxyRequest = http.request(
    {
      hostname: "127.0.0.1",
      port: 8000,
      path: requestUrl.pathname + requestUrl.search,
      method: request.method,
      headers,
    },
    (proxyResponse) => {
      response.writeHead(
        proxyResponse.statusCode || 502,
        proxyResponse.headers
      );
      proxyResponse.pipe(response);
    }
  );

  proxyRequest.on("error", (error) => {
    console.error("NexusAI proxy error:", error);

    if (!response.headersSent) {
      response.writeHead(502, { "Content-Type": "application/json" });
    }

    response.end(JSON.stringify({ detail: "Could not reach NexusAI." }));
  });

  request.pipe(proxyRequest);
}

function serveAppFile(request, response) {
  const distPath = path.resolve(__dirname, "..", "dist");
  const indexPath = path.join(distPath, "index.html");

  let pathname;

  try {
    pathname = decodeURIComponent(
      new URL(request.url || "/", "http://127.0.0.1").pathname
    );
  } catch {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }

  const relativePath =
    pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");

  const filePath = path.resolve(distPath, relativePath);

  if (
    filePath !== indexPath &&
    !filePath.startsWith(distPath + path.sep)
  ) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.stat(filePath, (error, stats) => {
    const fileToServe =
      !error && stats.isFile() ? filePath : indexPath;

    const contentTypes = {
      ".css": "text/css",
      ".html": "text/html",
      ".js": "text/javascript",
      ".json": "application/json",
      ".mjs": "text/javascript",
      ".png": "image/png",
      ".svg": "image/svg+xml",
      ".woff": "font/woff",
      ".woff2": "font/woff2",
    };

    const contentType =
      contentTypes[path.extname(fileToServe)] ||
      "application/octet-stream";

    response.writeHead(200, {
      "Content-Type": contentType,
    });

    fs.createReadStream(fileToServe).pipe(response);
  });
}

function startPackagedServer() {
  packagedServer = http.createServer((request, response) => {
    const pathname = new URL(
      request.url || "/",
      "http://127.0.0.1"
    ).pathname;

    if (pathname.startsWith("/api/")) {
      proxyApiRequest(request, response);
      return;
    }

    serveAppFile(request, response);
  });

  return new Promise((resolve, reject) => {
    packagedServer.once("error", reject);

    packagedServer.listen(PACKAGED_APP_PORT, "127.0.0.1", () => {
      const address = packagedServer.address();

      if (!address || typeof address === "string") {
        reject(new Error("Could not start Mochi's local app server."));
        return;
      }

      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

async function createWindow() {
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 950,
    minHeight: 650,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (app.isPackaged) {
    const appUrl = await startPackagedServer();
    await window.loadURL(appUrl);
  } else {
    await window.loadURL("http://127.0.0.1:5173");
  }
}

app.whenReady().then(async () => {
  session.defaultSession.setPermissionCheckHandler(
    (_webContents, permission) => permission === "media"
  );

  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
      const currentUrl = webContents.getURL();

      const trustedPage = app.isPackaged
        ? currentUrl.startsWith("http://127.0.0.1:")
        : currentUrl.startsWith("http://127.0.0.1:5173");

      const videoOnly =
        permission === "media" &&
        details.mediaTypes?.includes("video") &&
        !details.mediaTypes?.includes("audio");

      callback(trustedPage && Boolean(videoOnly));
    }
  );

  try {
    await startNexusAI();
  } catch (error) {
    console.error("Could not start NexusAI:", error);

    dialog.showErrorBox(
      "NexusAI could not start",
      "Mochi will open, but AI chat and PDF explanations may not work. Check that NexusAI is still in ~/nexusai."
    );
  }

  try {
    await createWindow();
  } catch (error) {
    console.error("Could not open Mochi:", error);
    dialog.showErrorBox("Mochi could not open", String(error));
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow().catch(console.error);
    }
  });
});

app.on("before-quit", () => {
  nexusProcess?.kill();
  packagedServer?.close();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});