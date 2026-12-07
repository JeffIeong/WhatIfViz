if (window.parent !== window && new URLSearchParams(location.search).get('embed') === '1') {
  document.body.classList.add('embedded')
  const observer = new ResizeObserver(() => {
    const height = Math.ceil(document.body.getBoundingClientRect().height)
    window.parent.postMessage({type: 'whatifviz:resize', height}, location.protocol === 'file:' ? '*' : location.origin)
  })
  observer.observe(document.body)
}
window.addEventListener('pagehide', () => {
  window.speechSynthesis?.cancel()
})
