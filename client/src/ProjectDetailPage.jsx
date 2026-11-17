import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Image as ImageIcon } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import BackToTop from "./BackToTop";
import ProjectCaseStudy from "./ProjectCaseStudy";
import { getPublishedProjects, projects } from "./data/projects";
import { isLocalProjectAsset, safeLiveUrl } from "./projectMedia";

function ProjectMedia({ project }) {
  const [videoError, setVideoError] = useState(false);
  const [videoAttempt, setVideoAttempt] = useState(0);
  const cover = isLocalProjectAsset(project.coverImage) ? project.coverImage : "";
  const video = isLocalProjectAsset(project.previewVideo) ? project.previewVideo : "";
  const poster = isLocalProjectAsset(project.poster) ? project.poster : cover;

  if (video && videoError) {
    return (
      <div className="project-page-media-error" role="status" aria-live="polite">
        <p>The {project.title} video could not be loaded.</p>
        <button type="button" onClick={() => {
          setVideoError(false);
          setVideoAttempt((attempt) => attempt + 1);
        }}>Try again</button>
      </div>
    );
  }
  if (video) {
    return <video key={videoAttempt} className="project-page-media-video" controls playsInline preload="metadata" poster={poster || undefined} aria-label={`${project.title} video demonstration`} onError={() => setVideoError(true)}><source src={video} type="video/mp4" />Your browser does not support video playback.</video>;
  }
  if (cover) return <img className="project-page-cover" src={cover} alt={`${project.title} project preview`} loading="lazy" />;

  return (
    <div className="project-page-media-placeholder" role="img" aria-label={`${project.title} media preview not yet available`}>
      <ImageIcon size={30} aria-hidden="true" />
      <span>Project media coming soon</span>
    </div>
  );
}

function ProjectDetailPage() {
  const { slug } = useParams();
  const project = getPublishedProjects(projects).find((item) => item.id === slug);

  if (!project) {
    return (
      <div className="site-wrapper">
        <Navbar />
        <main className="project-page-main project-not-found">
          <span className="section-label">PROJECT</span>
          <h1>Project not found</h1>
          <p>This project may have moved or is no longer available.</p>
          <Link className="button button-secondary" to="/#work"><ArrowLeft size={17} /> Back to projects</Link>
        </main>
        <Footer />
        <BackToTop />
      </div>
    );
  }

  const liveUrl = safeLiveUrl(project.liveUrl);

  return (
    <div className="site-wrapper project-detail-wrapper">
      <Navbar />
      <main className="project-page-main">
        <Link className="project-page-back" to="/#work"><ArrowLeft size={16} /> Back to projects</Link>
        <header className="project-page-hero">
          <div className="project-page-intro">
            <span className="section-label">{project.category}</span>
            <h1>{project.title}</h1>
            <p>{project.fullDescription || project.description}</p>
            {liveUrl && <div className="project-page-actions"><a className="button button-primary" href={liveUrl} target="_blank" rel="noopener noreferrer">Open live project <ArrowUpRight size={16} /></a></div>}
          </div>
          <div className="project-page-media"><ProjectMedia key={project.id} project={project} /></div>
        </header>

        {(project.gallery || []).some((item) => isLocalProjectAsset(typeof item === "string" ? item : item?.src)) && (
          <section className="project-page-gallery" aria-label={`${project.title} image gallery`}>
            {(project.gallery || []).map((item) => {
              const src = typeof item === "string" ? item : item?.src;
              if (!isLocalProjectAsset(src)) return null;
              const alt = typeof item === "string" ? `${project.title} project image` : item.alt || `${project.title} project image`;
              return <details className="project-page-gallery-item" key={src}><summary><img src={src} alt={alt} loading="lazy" /></summary><img className="project-page-gallery-expanded" src={src} alt={alt} loading="lazy" /></details>;
            })}
          </section>
        )}

        <ProjectCaseStudy project={project} />
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
}

export default ProjectDetailPage;
