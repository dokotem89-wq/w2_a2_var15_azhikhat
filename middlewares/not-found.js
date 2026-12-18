function notFound(req, res) {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({
      error: 'NotFound',
      message: 'The requested API endpoint was not found.'
    });
  }

  return res.status(404).render('error', {
    title: 'Not found',
    status: 404,
    message: 'Page not found',
    details: null
  });
}

module.exports = notFound;
