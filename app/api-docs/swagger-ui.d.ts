// the package only declares types for its main entry, which is for servers
declare module "swagger-ui-dist/swagger-ui-es-bundle.js" {
  const SwaggerUIBundle: import("swagger-ui-dist").SwaggerUIBundle;
  export default SwaggerUIBundle;
}
