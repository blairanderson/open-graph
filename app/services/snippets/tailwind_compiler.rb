require "open3"
require "tmpdir"

module Snippets
  class TailwindCompiler
    class CompilationError < StandardError; end

    BASE_CSS = <<~CSS.freeze
      @tailwind base;
      @tailwind components;
      @tailwind utilities;
    CSS

    def initialize(html:, css: "")
      @html = html.to_s
      @css = css.to_s
    end

    def call
      Dir.mktmpdir("snippet-tailwind") do |dir|
        input_css   = File.join(dir, "input.css")
        content_html = File.join(dir, "content.html")
        output_css  = File.join(dir, "output.css")

        File.write(input_css, BASE_CSS + "\n" + @css)
        File.write(content_html, @html)

        command = [ tailwind_binary, "-i", input_css, "-o", output_css, "--content", content_html, "--minify" ]
        env = { "TAILWIND_DISABLE_TOUCH" => "1" }

        stdout, stderr, status = Open3.capture3(env, *command)

        unless status.success?
          raise CompilationError, (stderr.presence || stdout.presence || "Tailwind compilation failed")
        end

        File.read(output_css)
      end
    rescue Errno::ENOENT => e
      raise CompilationError, e.message
    end

    private

    def tailwind_binary
      Rails.root.join("bin", "tailwindcss").to_s
    end
  end
end
