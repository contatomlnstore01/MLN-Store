-- Catálogo inicial (valores de exemplo, editáveis pelo /painel > Vendas > Catálogo)
INSERT INTO products (slug,name,description,category,price_cents,requires_quote,allow_quantity,max_quantity,options,form_fields,sort_order) VALUES
('site-institucional','Site institucional','Site profissional responsivo para sua empresa.','sites',149900,false,false,1,
 '[{"label":"Até 5 páginas","price_cents":149900},{"label":"Até 10 páginas","price_cents":249900}]',
 '[{"id":"empresa","label":"Nome da empresa e segmento","style":"short","required":true},{"id":"objetivo","label":"Objetivo do site","style":"paragraph","required":true},{"id":"funcionalidades","label":"Funcionalidades desejadas","style":"paragraph","required":false},{"id":"referencias","label":"Referências visuais (links)","style":"paragraph","required":false}]',10),
('loja-virtual','Loja virtual / e-commerce','Loja completa com catálogo e checkout. Requer orçamento.','sites',NULL,true,false,1,'[]',
 '[{"id":"empresa","label":"Nome da empresa e segmento","style":"short","required":true},{"id":"paginas","label":"Quantidade aproximada de páginas/produtos","style":"short","required":true},{"id":"funcionalidades","label":"Funcionalidades desejadas","style":"paragraph","required":true},{"id":"referencias","label":"Referências visuais (links)","style":"paragraph","required":false}]',20),
('landing-page','Landing Page','Página única de alta conversão.','landing',79900,false,true,5,'[]',
 '[{"id":"empresa","label":"Nome da empresa / produto","style":"short","required":true},{"id":"objetivo","label":"Objetivo da página","style":"paragraph","required":true},{"id":"referencias","label":"Referências visuais (links)","style":"paragraph","required":false}]',10),
('bot-discord','Bot de Discord personalizado','Bot sob medida para seu servidor.','bots',59900,false,false,1,
 '[{"label":"Básico (até 5 funções)","price_cents":59900},{"label":"Avançado (até 15 funções)","price_cents":129900}]',
 '[{"id":"servidor","label":"Nome do servidor / projeto","style":"short","required":true},{"id":"funcoes","label":"Funções desejadas","style":"paragraph","required":true}]',10),
('bot-whatsapp','Bot de WhatsApp','Atendimento automatizado no WhatsApp. Requer orçamento.','bots',NULL,true,false,1,'[]',
 '[{"id":"empresa","label":"Nome da empresa","style":"short","required":true},{"id":"fluxo","label":"Descreva o fluxo de atendimento","style":"paragraph","required":true}]',20),
('automacao-processos','Automação de processos','Integrações e automações entre sistemas. Requer orçamento.','automations',NULL,true,false,1,'[]',
 '[{"id":"sistemas","label":"Sistemas envolvidos","style":"short","required":true},{"id":"processo","label":"Processo a automatizar","style":"paragraph","required":true}]',10),
('chatbot-ia','Chatbot com inteligência artificial','Assistente com IA treinado com seus dados.','ai',189900,false,false,1,'[]',
 '[{"id":"empresa","label":"Nome da empresa","style":"short","required":true},{"id":"uso","label":"Onde e como o assistente será usado","style":"paragraph","required":true}]',10),
('manutencao-mensal','Manutenção mensal','Suporte e atualizações mensais (por mês).','custom',19900,false,true,12,'[]','[]',10),
('servico-personalizado','Serviço personalizado','Descreva o que precisa e enviaremos um orçamento.','custom',NULL,true,false,1,'[]',
 '[{"id":"descricao","label":"Descreva o serviço desejado","style":"paragraph","required":true},{"id":"prazo","label":"Prazo desejado","style":"short","required":false}]',20)
ON CONFLICT (slug) DO NOTHING;
