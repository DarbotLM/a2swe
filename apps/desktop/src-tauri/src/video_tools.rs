use std::{
    io::{BufRead, BufReader, Write},
    net::{TcpListener, TcpStream},
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};
use uuid::Uuid;

#[derive(Default)]
pub struct VideoTools(Mutex<Option<Server>>);

struct Server {
    process: Child,
    project: PathBuf,
    project_id: String,
    port: u16,
    route: String,
    #[cfg(windows)]
    _job: std::os::windows::io::OwnedHandle,
}

// Also close the renderer's descendants if Windows replaces a running installation.
#[cfg(windows)]
fn own_process(child: &Child) -> Result<std::os::windows::io::OwnedHandle, String> {
    use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle};
    use windows::Win32::{Foundation::HANDLE, System::JobObjects::*};
    unsafe {
        let handle = CreateJobObjectW(None, None).map_err(|e| e.to_string())?;
        let job = OwnedHandle::from_raw_handle(handle.0);
        let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
        limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        SetInformationJobObject(
            handle,
            JobObjectExtendedLimitInformation,
            (&raw const limits).cast(),
            std::mem::size_of_val(&limits) as u32,
        )
        .map_err(|e| e.to_string())?;
        AssignProcessToJobObject(handle, HANDLE(child.as_raw_handle()))
            .map_err(|e| e.to_string())?;
        Ok(job)
    }
}

impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.process.kill();
        let _ = self.process.wait();
    }
}

impl Server {
    fn launch(root: &Path, project: PathBuf, project_id: &str) -> Result<Self, String> {
        let studio = root.join("library/integrations/framegen");
        let python = std::env::var_os("A2SWE_FRAMEGEN_PYTHON")
            .map(PathBuf::from)
            .unwrap_or_else(|| root.join(".a2swe/speech315/python.exe"));
        if !studio.join("app.py").is_file() || !python.is_absolute() || !python.is_file() {
            return Err("FrameGen is not provisioned. Run scripts\\toolbox.ps1 -Step RenderDeps in this workspace.".into());
        }
        let port = TcpListener::bind(("127.0.0.1", 0))
            .and_then(|l| l.local_addr())
            .map_err(|e| e.to_string())?
            .port();
        let route = Uuid::new_v4().simple().to_string();
        let mut cmd = Command::new(python);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000);
        }
        // The visible desktop iframe is the client. Do not open a second browser.
        let mut process = cmd
            .current_dir(studio)
            .env(
                "A2SWE_FRAMEGEN_PROJECT",
                crate::portable_path(project.clone()),
            )
            .env("PYTHONUTF8", "1")
            .env("A2SWE_FRAMEGEN_DESKTOP", "1")
            .args([
                "-B",
                "-m",
                "streamlit",
                "run",
                "app.py",
                "--server.headless=true",
                "--browser.gatherUsageStats=false",
                "--server.address=127.0.0.1",
                "--server.port",
                &port.to_string(),
                "--server.baseUrlPath",
                &route,
                "--server.fileWatcherType=none",
            ])
            .stdin(Stdio::null())
            .spawn()
            .map_err(|e| format!("Cannot start FrameGen: {e}"))?;
        #[cfg(windows)]
        let job = own_process(&process).map_err(|e| {
            let _ = process.kill();
            let _ = process.wait();
            format!("Cannot supervise FrameGen: {e}")
        })?;
        Ok(Self {
            process,
            project,
            project_id: project_id.into(),
            port,
            route,
            #[cfg(windows)]
            _job: job,
        })
    }

    fn ready(&self) -> std::io::Result<bool> {
        let timeout = Duration::from_millis(250);
        let mut socket = TcpStream::connect_timeout(&([127, 0, 0, 1], self.port).into(), timeout)?;
        socket.set_read_timeout(Some(timeout))?;
        socket.set_write_timeout(Some(timeout))?;
        write!(
            socket,
            "GET /{}/_stcore/health HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nConnection: close\r\n\r\n",
            self.route, self.port
        )?;
        let mut status = String::new();
        BufReader::new(socket).read_line(&mut status)?;
        Ok(status.split_whitespace().nth(1) == Some("200"))
    }
}

impl VideoTools {
    pub fn retain_project(&self, selected: Option<&str>) {
        if let Ok(mut slot) = self.0.lock() {
            if slot
                .as_ref()
                .is_some_and(|s| Some(s.project_id.as_str()) != selected)
            {
                slot.take();
            }
        }
    }

    pub fn start(&self, root: &Path, project_id: &str) -> Result<String, String> {
        let root = crate::workspace::verified_workspace(root).ok_or("Invalid a2swe workspace")?;
        let project = crate::native_workspace::resolve_project(&root, project_id)?;
        if project != root.join("projects").join(project_id) {
            return Err("FrameGen requires a project directory without aliases.".into());
        }
        let route = {
            let mut slot = self.0.lock().map_err(|_| "Video Tools unavailable")?;
            if let Some(server) = slot.as_mut() {
                if server.project != project
                    || server
                        .process
                        .try_wait()
                        .map_err(|e| e.to_string())?
                        .is_some()
                {
                    slot.take();
                }
            }
            if slot.is_none() {
                *slot = Some(Server::launch(&root, project, project_id)?);
            }
            slot.as_ref().unwrap().route.clone()
        };
        let deadline = Instant::now() + Duration::from_secs(30);
        loop {
            {
                let mut slot = self.0.lock().map_err(|_| "Video Tools unavailable")?;
                let server = slot
                    .as_mut()
                    .filter(|s| s.route == route)
                    .ok_or("FrameGen project changed")?;
                if let Some(status) = server.process.try_wait().map_err(|e| e.to_string())? {
                    slot.take();
                    return Err(format!(
                        "FrameGen exited ({status}). Check the workspace renderer dependencies."
                    ));
                }
                if server.ready().unwrap_or(false) {
                    return Ok(format!(
                        "http://127.0.0.1:{}/{route}/?embed=true",
                        server.port
                    ));
                }
                if Instant::now() >= deadline {
                    slot.take();
                    return Err("Timed out starting FrameGen Studio.".into());
                }
            }
            thread::sleep(Duration::from_millis(125));
        }
    }
}
