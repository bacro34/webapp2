"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSupabaseClient, useUser } from "@supabase/auth-helpers-react";

// Simple Shadcn/ui-inspired dashboard layout
// Sidebar + main content area

const sidebarLinks = [
	{ name: "Dashboard", href: "/dashboard" },
	{ name: "Projects", href: "/projects" },
	{ name: "Study Sessions", href: "/study" },
	{ name: "Profile", href: "/profile" },
];

export default function DashboardPage() {
	const router = useRouter();
	const handleOpenProject = async (project) => {
		setLoading(true);
		setProgress(0);
		console.log('Open project clicked:', project);
		if (!project.files || project.files.length === 0) {
			setLoading(false);
			return;
		}
		// Check for existing main session for this project
		const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";
		const checkResp = await fetch(`${backendUrl}/api/study-session/main/${project.id}`);
		if (checkResp.ok) {
			const existing = await checkResp.json();
			if (existing && existing.id) {
				console.log('Found existing main session:', existing.id);
				setProgress(100);
				router.push(`/study/${existing.id}/main`);
				setTimeout(() => setLoading(false), 1200);
				return;
			}
		}
		// If not found, generate new sessions
		const fileTexts = [];
		for (const file of project.files) {
			setProgress(10);
			const { data } = await supabase.storage
				.from('project-files')
				.createSignedUrl(file.url, 60 * 10);
			if (data?.signedUrl) {
				const resp = await fetch(data.signedUrl);
				const text = await resp.text();
				fileTexts.push(text);
			}
		}
		setProgress(30);
		const payload = {
			projectId: project.id,
			files: project.files.map(f => f.url),
			text: fileTexts.join('\n\n'),
		};
		console.log('Payload to backend:', payload);
		const resp = await fetch(`${backendUrl}/api/study-session`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload),
		});
		setProgress(80);
		if (resp.ok) {
			const data = await resp.json();
			console.log('Study session response:', data);
			setProgress(100);
			if (data && data.sessionId) {
				setProgress(100);
				router.push(`/study/${data.sessionId}/main`);
				setTimeout(() => setLoading(false), 1200);
			} else {
				setLoading(false);
				console.error('Error: Backend did not return a valid sessionId.', data);
				alert('Error: Backend did not return a valid sessionId. Please try again or check your files.');
			}
		} else {
			setLoading(false);
			console.log('Error: Study session failed to create.', await resp.text());
		}
	};
	const supabase = useSupabaseClient();
	const user = useUser();
	const [modalOpen, setModalOpen] = useState(false);
	const [projectTitle, setProjectTitle] = useState("");
	const [projectDesc, setProjectDesc] = useState("");
	const [files, setFiles] = useState<File[]>([]);
	const [projects, setProjects] = useState<
		{ id: string; title: string; description: string; files?: any[] }[]
	>([]);
	const [loading, setLoading] = useState(false);
	const [progress, setProgress] = useState(0);

	// Fetch projects for logged-in user
	useEffect(() => {
		if (!user) return;
		setLoading(true);
		supabase
			.from("projects")
			.select("id, title, description, files")
			.eq("user_id", user.id)
			.order("created_at", { ascending: false })
			.then(({ data, error }) => {
				if (!error && data) {
					setProjects(data);
				}
				setLoading(false);
			});
	}, [user, modalOpen, supabase]);

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		if (!e.target.files) return;
		setFiles(Array.from(e.target.files));
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!user) return;
		// 1. Upload files to Supabase Storage
		const uploadedFiles: any[] = [];
		for (const file of files) {
			const safeFileName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
			const filePath = `${user.id}/${Date.now()}_${safeFileName}`;
			const { error: uploadError } = await supabase.storage
				.from("project-files")
				.upload(filePath, file);
			if (!uploadError) {
				uploadedFiles.push({
					name: file.name,
					url: filePath,
					type: file.type,
				});
			} else {
				alert("File upload failed: " + uploadError.message);
				return;
			}
		}
		// 2. Save project to Supabase
		const { error } = await supabase.from("projects").insert({
			user_id: user.id,
			title: projectTitle,
			description: projectDesc,
			files: uploadedFiles,
		});
		if (!error) {
			setModalOpen(false);
			setProjectTitle("");
			setProjectDesc("");
			setFiles([]);
			// Refetch projects
			supabase
				.from("projects")
				.select("id, title, description, files")
				.eq("user_id", user.id)
				.order("created_at", { ascending: false })
				.then(({ data, error }) => {
					if (!error && data) {
						setProjects(data);
					}
				});
		}
	};

	if (!user) {
		return (
			<main className="flex flex-col items-center justify-center min-h-screen text-white">
				<h1 className="text-2xl font-bold mb-4">
					Please log in to view your dashboard.
				</h1>
			</main>
		);
	}

	return (
		<>
			{loading && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-emerald-900 via-gray-900 to-emerald-700 animate-pulse">
					<div className="flex flex-col items-center p-10 rounded-2xl bg-black bg-opacity-80 shadow-2xl border-4 border-emerald-500">
						<div className="mb-6 flex flex-col items-center">
							<div className="relative mb-4">
								<div className="absolute inset-0 animate-spin-slow">
									<svg width="80" height="80" viewBox="0 0 80 80">
										<circle
											cx="40"
											cy="40"
											r="36"
											stroke="#34d399"
											strokeWidth="8"
											fill="none"
											strokeDasharray="56 56"
										/>
									</svg>
								</div>
								<div className="absolute inset-0 flex items-center justify-center">
									<svg width="40" height="40" viewBox="0 0 40 40">
										<circle
											cx="20"
											cy="20"
											r="16"
											stroke="#fff"
											strokeWidth="4"
											fill="none"
										/>
									</svg>
								</div>
								<div className="relative flex items-center justify-center">
									<span className="text-emerald-400 text-3xl font-extrabold animate-bounce">
										✨
									</span>
								</div>
							</div>
							<span className="text-white text-2xl font-bold mb-2 drop-shadow-lg">
								Generating Study Magic...
							</span>
							<span className="text-emerald-300 text-lg font-medium mb-2">
								Sit back and relax while your project comes to life!
							</span>
						</div>
						<div className="w-72 h-8 bg-gray-800 rounded-full overflow-hidden mb-4 border-2 border-emerald-400">
							<div
								className="h-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-emerald-700 animate-progress"
								style={{ width: `${progress}%` }}
							></div>
						</div>
						<span className="text-gray-200 text-lg font-mono tracking-wide">
							{progress < 100
								? `Progress: ${progress}%`
								: "Complete!"}
						</span>
						<div className="mt-6 flex gap-2">
							<span className="text-emerald-400 animate-bounce">📚</span>
							<span className="text-emerald-400 animate-bounce delay-200">
								🧠
							</span>
							<span className="text-emerald-400 animate-bounce delay-400">
								💡
							</span>
						</div>
					</div>
				</div>
			)}
			<div className="flex min-h-screen bg-[#18181b]">
				{/* Sidebar */}
				<aside className="w-64 bg-[#18181b] text-white flex flex-col border-r border-[#232336]">
					<div className="px-6 py-8 text-2xl font-bold text-emerald-400">
						StudyBuddy
					</div>
					<nav className="flex-1 px-4">
						<ul className="space-y-2">
							{sidebarLinks.map((link) => (
								<li key={link.name}>
									<a
										href={link.href}
										className="block px-3 py-2 rounded hover:bg-emerald-500 hover:text-black transition font-medium"
									>
										{link.name}
									</a>
								</li>
							))}
						</ul>
					</nav>
					<div className="px-6 py-4 text-xs text-gray-400 border-t border-[#232336]">
						Logged in as you
					</div>
				</aside>
				{/* Main content */}
				<main className="flex-1 flex flex-col items-start justify-start">
					<div className="w-full max-w-5xl p-8">
						<div className="flex flex-col md:flex-row md:items-center mb-8">
							<h1 className="text-4xl font-extrabold text-emerald-400 tracking-tight md:flex-1">
								Dashboard
							</h1>
							<div className="md:flex md:justify-end w-full">
								<button
									className="bg-emerald-500 text-black px-6 py-3 rounded-lg shadow hover:bg-emerald-400 transition font-semibold text-lg"
									onClick={() => setModalOpen(true)}
								>
									+ New Project
								</button>
							</div>
						</div>
						{/* Project cards */}
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
							{loading ? (
								<div className="col-span-full text-center text-gray-400 py-12 text-lg">
									Loading projects...
								</div>
							) : projects.length === 0 ? (
								<div className="col-span-full text-center text-gray-400 py-12 text-lg">
									No projects yet. Add one to get started!
								</div>
							) : (
								projects.map((project) => (
									<div
										key={project.id}
										className="bg-gradient-to-br from-[#232336] via-[#18181b] to-[#232336] rounded-2xl shadow-lg p-7 border border-[#2d2d44] text-white flex flex-col justify-between min-h-[180px] hover:border-emerald-400 transition"
									>
										<div className="bg-[#232336] rounded-xl p-4 w-full h-full overflow-hidden">
											<h2 className="text-2xl font-bold mb-2 text-emerald-400 break-words truncate">
												{project.title}
											</h2>
											<p className="text-gray-300 mb-4 break-words truncate">
												{project.description}
											</p>
											{project.files && project.files.length > 0 && (
												<div className="mt-2">
													<h3 className="text-emerald-300 text-base font-semibold mb-1">
														Files:
													</h3>
													<ul className="space-y-1 text-sm">
														{project.files.map((file, idx) => (
															<li
																key={idx}
																className="flex items-center gap-2 w-full overflow-hidden"
															>
																<span className="text-gray-200 truncate w-48">
																	{file.name}
																</span>
																<span className="text-xs text-gray-400">
																	({file.type})
																</span>
															</li>
														))}
													</ul>
												</div>
											)}
										</div>
															<button
																className="bg-emerald-500 text-black px-4 py-2 rounded-lg font-semibold shadow hover:bg-emerald-400 transition self-start mt-4"
																onClick={() => handleOpenProject(project)}
															>
																Open
															</button>
									</div>
								))
							)}
						</div>
					</div>
					{/* Modal for new project */}
					{modalOpen && (
						<div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
							<div className="bg-[#232336] rounded-2xl p-8 w-full max-w-md shadow-2xl border border-[#2d2d44] text-white">
								<h2 className="text-2xl font-bold mb-6 text-emerald-400">
									New Project
								</h2>
								<form onSubmit={handleSubmit} className="space-y-5">
									<input
										type="text"
										placeholder="Project Title"
										value={projectTitle}
										onChange={(e) => setProjectTitle(e.target.value)}
										className="w-full px-4 py-3 border border-[#232336] rounded-lg bg-[#18181b] text-white placeholder-gray-400 text-lg"
										required
									/>
									<textarea
										placeholder="Project Description"
										value={projectDesc}
										onChange={(e) => setProjectDesc(e.target.value)}
										className="w-full px-4 py-3 border border-[#232336] rounded-lg bg-[#18181b] text-white placeholder-gray-400 text-lg"
										required
									/>
									<input
										type="file"
										accept=".pdf,.txt,.doc,.docx"
										multiple
										onChange={handleFileChange}
										className="w-full px-4 py-3 border border-[#232336] rounded-lg bg-[#18181b] text-white text-lg"
									/>
									{files.length > 0 && (
										<ul className="mt-2 text-base text-emerald-200">
											{files.map((file, idx) => (
												<li key={idx}>{file.name}</li>
											))}
										</ul>
									)}
									<div className="flex justify-end gap-2 mt-6">
										<button
											type="button"
											onClick={() => setModalOpen(false)}
											className="px-5 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 text-base"
										>
											Cancel
										</button>
										<button
											type="submit"
											className="px-5 py-2 bg-emerald-500 text-black rounded-lg hover:bg-emerald-400 font-semibold text-base"
										>
											Save
										</button>
									</div>
								</form>
							</div>
						</div>
					)}
				</main>
			</div>
		</>
	);
}

// Add these to your CSS (e.g. globals.css or in a <style> tag):
/*
.animate-spin-slow {
  animation: spin 2.5s linear infinite;
}
@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
.animate-progress {
  animation: progressBar 1.2s ease-in-out;
}
@keyframes progressBar {
  0% { width: 0; }
  100% { width: 100%; }
}
*/


