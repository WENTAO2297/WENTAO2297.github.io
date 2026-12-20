import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { r as readPostFileEntries, S as SITE_CONFIG } from './site-config.D5EHtAzp.js';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSlug from 'rehype-slug';
import rehypeKatex from 'rehype-katex';
import rehypeShiki from '@shikijs/rehype';
import rehypeStringify from 'rehype-stringify';
import { bundledLanguages } from 'shiki';
import 'katex/contrib/mhchem';

const ICONS = {
  "brands:github": { w: 512, d: "M174 397C174 399 172 401 169 401C165 401 163 400 163 397C163 395 165 394 168 394C171 394 174 395 174 397ZM143 393C142 395 144 397 147 398C150 399 153 398 153 396C154 394 152 392 149 391C146 390 144 391 143 393ZM187 391C184 392 182 394 182 396C183 398 185 399 188 399C191 398 193 396 193 394C193 392 190 391 187 391ZM253 8C114 8 8 113 8 252C8 363 78 458 178 491C190 494 195 486 195 479C195 473 195 439 195 418C195 418 125 433 110 388C110 388 98 359 82 351C82 351 59 336 84 336C84 336 109 338 122 362C144 400 181 389 195 383C197 367 204 356 211 349C155 343 99 335 99 238C99 211 106 197 122 180C120 173 111 146 125 112C146 105 194 139 194 139C214 133 236 130 257 130C278 130 300 133 320 139C320 139 368 105 389 112C402 146 394 173 391 180C407 197 417 211 417 238C417 335 358 343 302 349C311 357 319 372 319 395C319 429 319 471 319 479C319 485 324 493 336 491C436 458 504 363 504 252C504 113 392 8 253 8ZM105 353C104 354 104 356 106 358C108 360 110 360 111 359C112 358 112 356 110 354C109 352 107 352 105 353ZM94 345C94 346 95 348 97 349C98 350 100 349 101 348C102 347 101 345 99 344C97 344 95 344 94 345ZM127 380C125 382 126 385 128 387C130 389 133 389 135 388C136 386 135 383 133 381C131 379 128 379 127 380ZM115 366C114 367 114 369 115 372C117 374 120 375 121 374C123 373 123 370 121 368C120 365 117 364 115 366Z" },
  "solid:arrow-right": { w: 512, d: "M503 279C515 266 515 246 503 233L343 73C330 61 310 61 297 73C285 86 285 106 297 119L403 224H32C14 224 0 238 0 256C0 274 14 288 32 288H403L297 393C285 406 285 426 297 439C310 451 330 451 343 439L503 279Z" },
  "solid:arrow-up": { w: 384, d: "M215 17C202 5 182 5 169 17L9 177C-3 190 -3 210 9 223C22 235 42 235 55 223L160 117V488C160 506 174 520 192 520C210 520 224 506 224 488V117L329 223C342 235 362 235 375 223C387 210 387 190 375 177L215 17Z" },
  "solid:backward-step": { w: 320, d: "M267.5 440.6c9.5 7.9 22.8 9.7 34.1 4.4s18.4-16.6 18.4-29V96c0-12.4-7.2-23.7-18.4-29s-24.5-3.6-34.1 4.4l-192 160L64 241V96c0-17.7-14.3-32-32-32S0 78.3 0 96V416c0 17.7 14.3 32 32 32s32-14.3 32-32V271l11.5 9.6 192 160z" },
  "solid:bars": { w: 448, d: "M0 96C0 78 14 64 32 64H416C434 64 448 78 448 96C448 114 434 128 416 128H32C14 128 0 114 0 96ZM0 256C0 238 14 224 32 224H416C434 224 448 238 448 256C448 274 434 288 416 288H32C14 288 0 274 0 256ZM448 416C448 434 434 448 416 448H32C14 448 0 434 0 416C0 398 14 384 32 384H416C434 384 448 398 448 416Z" },
  "solid:blog": { w: 512, d: "M224 24C224 11 235 0 248 0C394 0 512 118 512 264C512 277 501 288 488 288C475 288 464 277 464 264C464 145 367 48 248 48C235 48 224 37 224 24ZM80 96C107 96 128 118 128 144V368C128 395 150 416 176 416C203 416 224 395 224 368C224 342 203 320 176 320C167 320 160 313 160 304V240C160 231 167 224 176 224C256 224 320 289 320 368C320 448 256 512 176 512C97 512 32 448 32 368V144C32 118 54 96 80 96ZM248 96C341 96 416 171 416 264C416 277 405 288 392 288C379 288 368 277 368 264C368 198 314 144 248 144C235 144 224 133 224 120C224 107 235 96 248 96Z" },
  "solid:camera": { w: 512, d: "M149 65 139 96H64C29 96 0 125 0 160V416C0 451 29 480 64 480H448C483 480 512 451 512 416V160C512 125 483 96 448 96H373L363 65C356 45 338 32 317 32H195C174 32 156 45 149 65ZM256 192C309 192 352 235 352 288C352 341 309 384 256 384C203 384 160 341 160 288C160 235 203 192 256 192Z" },
  "solid:chart-line": { w: 512, d: "M64 64C64 46 50 32 32 32C14 32 0 46 0 64V400C0 444 36 480 80 480H480C498 480 512 466 512 448C512 430 498 416 480 416H80C71 416 64 409 64 400V64ZM471 151C483 138 483 118 471 105C458 93 438 93 425 105L320 211L263 153C250 141 230 141 217 153L121 249C109 262 109 282 121 295C134 307 154 307 167 295L240 221L297 279C310 291 330 291 343 279L471 151Z" },
  "solid:chevron-down": { w: 448, d: "M201 407C214 419 234 419 247 407L439 215C451 202 451 182 439 169C426 157 406 157 393 169L224 339L55 169C42 157 22 157 9 169C-3 182 -3 202 9 215L201 407Z" },
  "solid:chevron-left": { w: 320, d: "M9 233C-3 246 -3 266 9 279L201 471C214 483 234 483 247 471C259 458 259 438 247 425L77 256L247 87C259 74 259 54 247 41C234 29 214 29 201 41L9 233Z" },
  "solid:chevron-right": { w: 320, d: "M311 233C324 246 324 266 311 279L119 471C107 483 86 483 74 471C61 458 61 438 74 425L243 256L74 87C61 74 61 54 74 41C86 29 107 29 119 41L311 233Z" },
  "solid:circle-info": { w: 512, d: "M256 512C397 512 512 397 512 256C512 115 397 0 256 0C115 0 0 115 0 256C0 397 115 512 256 512ZM224 160C224 142 238 128 256 128C274 128 288 142 288 160C288 178 274 192 256 192C238 192 224 178 224 160ZM216 224H264C277 224 288 235 288 248V336H296C309 336 320 347 320 360C320 373 309 384 296 384H216C203 384 192 373 192 360C192 347 203 336 216 336H240V272H216C203 272 192 261 192 248C192 235 203 224 216 224Z" },
  "solid:clock-rotate-left": { w: 576, d: "M288 64C394 64 480 150 480 256C480 362 394 448 288 448C223 448 165 416 130 366C120 351 100 348 86 358C71 368 68 388 78 402C124 469 201 512 288 512C429 512 544 397 544 256C544 115 429 0 288 0C202 0 127 42 80 107V80C80 62 66 48 48 48C30 48 16 62 16 80V192C16 210 30 224 48 224H73C73 224 74 224 74 224H160C178 224 192 210 192 192C192 174 178 160 160 160H122C155 103 217 64 288 64ZM312 152C312 139 301 128 288 128C275 128 264 139 264 152V256C264 262 267 269 271 273L343 345C352 354 368 354 377 345C386 336 386 320 377 311L312 246V152Z" },
  "solid:comment-dots": { w: 512, d: "M256 480C397 480 512 373 512 240C512 108 397 0 256 0C115 0 0 108 0 240C0 294 19 344 52 385L3 477C-2 486 -1 497 6 504C13 512 24 514 34 510L152 459C184 473 219 480 256 480ZM128 208C146 208 160 222 160 240C160 258 146 272 128 272C110 272 96 258 96 240C96 222 110 208 128 208ZM256 208C274 208 288 222 288 240C288 258 274 272 256 272C238 272 224 258 224 240C224 222 238 208 256 208ZM352 240C352 222 366 208 384 208C402 208 416 222 416 240C416 258 402 272 384 272C366 272 352 258 352 240Z" },
  "solid:comments": { w: 576, d: "M384 144C384 241 298 320 192 320C165 320 140 315 117 306L35 349C26 354 15 352 7 345C-1 338 -2 326 3 317L38 250C14 220 0 184 0 144C0 47 86 -32 192 -32C298 -32 384 47 384 144ZM384 512C290 512 212 450 195 368C315 367 420 281 431 165C514 185 576 254 576 336C576 376 562 412 538 442L573 509C578 518 576 530 569 537C562 545 550 546 541 541L459 498C436 507 411 512 384 512Z" },
  "solid:compact-disc": { w: 512, d: "M0 256a256 256 0 1 1 512 0A256 256 0 1 1 0 256zm256 96a96 96 0 1 0 0-192 96 96 0 1 0 0 192zm0-128a32 32 0 1 1 0 64 32 32 0 1 1 0-64zM96 256c0-88.4 71.6-160 160-160c17.7 0 32-14.3 32-32s-14.3-32-32-32C132.3 32 32 132.3 32 256c0 17.7 14.3 32 32 32s32-14.3 32-32z" },
  "solid:envelope": { w: 512, d: "M48 64C22 64 0 86 0 112C0 127 7 141 19 150L227 306C244 319 268 319 285 306L493 150C505 141 512 127 512 112C512 86 491 64 464 64H48ZM0 196V384C0 419 29 448 64 448H448C483 448 512 419 512 384V196L314 345C280 370 233 370 198 345L0 196Z" },
  "solid:folder-open": { w: 576, d: "M56 226 32 296V96C32 61 61 32 96 32H235C249 32 262 37 274 45L312 74C317 78 324 80 331 80H448C484 80 512 109 512 144V160H147C106 160 69 186 56 226ZM478 448H99C66 448 43 416 54 385L102 241C108 221 126 208 147 208H526C559 208 582 240 571 271L523 415C517 435 498 448 478 448Z" },
  "solid:forward-step": { w: 320, d: "M52.5 440.6c-9.5 7.9-22.8 9.7-34.1 4.4S0 428.4 0 416V96C0 83.6 7.2 72.3 18.4 67s24.5-3.6 34.1 4.4l192 160L256 241V96c0-17.7 14.3-32 32-32s32 14.3 32 32V416c0 17.7-14.3 32-32 32s-32-14.3-32-32V271l-11.5 9.6-192 160z" },
  "solid:gear": { w: 512, d: "M195 10C198 -5 211 -16 226 -16H286C301 -16 315 -5 318 10L332 80C346 86 359 93 371 102L439 80C454 75 469 81 477 94L507 146C514 159 512 176 500 186L447 233C448 241 448 248 448 256C448 264 448 271 447 279L500 326C512 336 514 353 507 366L477 418C469 431 454 437 439 432L371 410C359 419 346 427 332 433L318 503C315 517 302 528 286 528H227C211 528 198 517 195 503L181 433C167 427 154 419 142 410L74 432C59 437 43 431 36 418L6 366C-2 353 1 336 12 326L66 279C65 271 64 264 64 256C64 248 65 241 66 233L12 186C1 176 -2 159 6 146L36 94C43 81 59 75 74 80L141 102C153 93 167 86 181 79L195 10ZM256 336C300 336 336 300 336 256C336 212 300 176 256 176C212 176 176 212 176 256C176 300 212 336 256 336Z" },
  "solid:graduation-cap": { w: 576, d: "M48 196 257 282C267 286 277 288 288 288C299 288 309 286 319 282L561 182C570 178 576 170 576 160C576 150 570 142 561 138L319 38C309 34 299 32 288 32C277 32 267 34 257 38L15 138C6 142 0 150 0 160V456C0 469 11 480 24 480C37 480 48 469 48 456V196ZM96 268V384C96 437 182 480 288 480C394 480 480 437 480 384V267L337 326C322 333 305 336 288 336C271 336 255 333 239 326L96 267ZM96 268Z" },
  "solid:home": { w: 512, d: "M278 9C266 -3 247 -3 234 9L10 217C1 226 -3 240 2 252C7 264 19 272 32 272H48V448C48 483 77 512 112 512H400C435 512 464 483 464 448V272H480C493 272 505 264 510 252C515 240 511 226 502 217L278 9ZM240 320H272C299 320 320 342 320 368V464H192V368C192 342 214 320 240 320Z" },
  "solid:link": { w: 576, d: "M420 96C403 96 387 101 373 109C357 93 339 79 318 69C346 45 382 32 420 32C506 32 576 102 576 189C576 230 560 270 530 299L459 370C430 400 390 416 349 416C262 416 192 346 192 260C192 258 192 257 192 255C193 237 207 223 225 224C243 224 257 239 256 257C256 258 256 259 256 259C256 311 298 352 349 352C373 352 397 342 414 325L485 254C502 236 512 213 512 188C512 137 471 96 420 96ZM275 173C273 173 271 171 270 170C257 164 243 160 228 160C203 160 180 170 162 187L91 258C74 276 64 299 64 324C64 375 105 416 157 416C173 416 189 412 203 404C219 420 237 433 258 443C230 467 194 480 157 480C70 480 0 410 0 324C0 282 17 242 46 213L117 142C146 113 186 96 228 96C314 96 384 167 384 253C384 254 384 256 384 257C384 275 369 289 351 288C334 288 320 273 320 255C320 255 320 254 320 253C320 219 302 190 275 174ZM275 173Z" },
  "solid:list-ul": { w: 512, d: "M48 144C75 144 96 123 96 96C96 69 75 48 48 48C21 48 0 69 0 96C0 123 21 144 48 144ZM192 64C174 64 160 78 160 96C160 114 174 128 192 128H480C498 128 512 114 512 96C512 78 498 64 480 64H192ZM192 224C174 224 160 238 160 256C160 274 174 288 192 288H480C498 288 512 274 512 256C512 238 498 224 480 224H192ZM192 384C174 384 160 398 160 416C160 434 174 448 192 448H480C498 448 512 434 512 416C512 398 498 384 480 384H192ZM48 464C75 464 96 443 96 416C96 389 75 368 48 368C21 368 0 389 0 416C0 443 21 464 48 464ZM96 256C96 229 75 208 48 208C21 208 0 229 0 256C0 283 21 304 48 304C75 304 96 283 96 256Z" },
  "solid:moon": { w: 384, d: "M223.5 32C100 32 0 132.3 0 256S100 480 223.5 480c60.6 0 115.5-24.2 155.8-63.4c5-4.9 6.3-12.5 3.1-18.7s-10.1-9.7-17-8.5c-9.8 1.7-19.8 2.6-30.1 2.6c-96.9 0-175.5-78.8-175.5-176c0-65.8 36-123.1 89.3-153.3c6.1-3.5 9.2-10.5 7.7-17.3s-7.3-11.9-14.3-12.5c-6.3-.5-12.6-.8-19-.8z" },
  "solid:sun": { w: 512, d: "M361.5 1.2c5 2.1 8.6 6.6 9.6 11.9L391 121l107.9 19.8c5.3 1 9.8 4.6 11.9 9.6s1.5 10.7-1.6 15.2L446.9 256l62.3 90.3c3.1 4.5 3.7 10.2 1.6 15.2s-6.6 8.6-11.9 9.6L391 391 371.1 498.9c-1 5.3-4.6 9.8-9.6 11.9s-10.7 1.5-15.2-1.6L256 446.9l-90.3 62.3c-4.5 3.1-10.2 3.7-15.2 1.6s-8.6-6.6-9.6-11.9L121 391 13.1 371.1c-5.3-1-9.8-4.6-11.9-9.6s-1.5-10.7 1.6-15.2L65.1 256 2.8 165.7c-3.1-4.5-3.7-10.2-1.6-15.2s6.6-8.6 11.9-9.6L121 121 140.9 13.1c1-5.3 4.6-9.8 9.6-11.9s10.7-1.5 15.2 1.6L256 65.1 346.3 2.8c4.5-3.1 10.2-3.7 15.2-1.6zM160 256a96 96 0 1 1 192 0 96 96 0 1 1 -192 0zm224 0a128 128 0 1 0 -256 0 128 128 0 1 0 256 0z" },
  "solid:music": { w: 512, d: "M468 7C476 13 480 22 480 32V336C480 380 437 416 384 416C331 416 288 380 288 336C288 292 331 256 384 256C395 256 406 258 416 261V144L192 194V400C192 444 149 480 96 480C43 480 0 444 0 400C0 356 43 320 96 320C107 320 118 322 128 325V96C128 81 138 68 153 65L441 1C451 -1 461 1 468 7Z" },
  "solid:paste": { w: 512, d: "M64 0C29 0 0 29 0 64V384C0 419 29 448 64 448H176V224C176 162 226 112 288 112H352V64C352 29 323 0 288 0H64ZM248 112H104C91 112 80 101 80 88C80 75 91 64 104 64H248C261 64 272 75 272 88C272 101 261 112 248 112ZM288 160C253 160 224 189 224 224V448C224 483 253 512 288 512H448C483 512 512 483 512 448V283C512 266 505 249 493 237L435 179C423 167 407 160 390 160H288Z" },
  "solid:pause": { w: 384, d: "M48 32C22 32 0 54 0 80V432C0 459 22 480 48 480H112C139 480 160 459 160 432V80C160 54 139 32 112 32H48ZM272 32C246 32 224 54 224 80V432C224 459 246 480 272 480H336C363 480 384 459 384 432V80C384 54 363 32 336 32H272Z" },
  "solid:play": { w: 448, d: "M91 37C79 30 64 30 52 38C39 45 32 58 32 72V440C32 454 40 467 52 474C64 482 79 482 91 475L427 291C440 284 448 271 448 256C448 241 440 228 427 221L91 37Z" },
  "solid:repeat": { w: 512, d: "M0 224c0 17.7 14.3 32 32 32s32-14.3 32-32c0-53 43-96 96-96H320v32c0 12.9 7.8 24.6 19.8 29.6s25.7 2.2 34.9-6.9l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-9.2-9.2-22.9-11.9-34.9-6.9S320 19.1 320 32V64H160C71.6 64 0 135.6 0 224zm512 64c0-17.7-14.3-32-32-32s-32 14.3-32 32c0 53-43 96-96 96H192V352c0-12.9-7.8-24.6-19.8-29.6s-25.7-2.2-34.9 6.9l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c9.2 9.2 22.9 11.9 34.9 6.9s19.8-16.6 19.8-29.6V448H352c88.4 0 160-71.6 160-160z" },
  "solid:search": { w: 512, d: "M416 208C416 254 401 296 376 331L503 457C515 470 515 490 503 503C490 515 470 515 457 503L331 376C296 401 254 416 208 416C93 416 0 323 0 208C0 93 93 0 208 0C323 0 416 93 416 208ZM208 352C288 352 352 288 352 208C352 128 288 64 208 64C128 64 64 128 64 208C64 288 128 352 208 352Z" },
  "solid:shuffle": { w: 512, d: "M403.8 34.4c12-5 25.7-2.2 34.9 6.9l64 64c6 6 9.4 14.1 9.4 22.6s-3.4 16.6-9.4 22.6l-64 64c-9.2 9.2-22.9 11.9-34.9 6.9s-19.8-16.6-19.8-29.6V160H352c-10.1 0-19.6 4.7-25.6 12.8L284 229.3 244 176l31.2-41.6C293.3 110.2 321.8 96 352 96h32V64c0-12.9 7.8-24.6 19.8-29.6zM164 282.7L204 336l-31.2 41.6C154.7 401.8 126.2 416 96 416H32c-17.7 0-32-14.3-32-32s14.3-32 32-32H96c10.1 0 19.6-4.7 25.6-12.8L164 282.7zm274.6 188c-9.2 9.2-22.9 11.9-34.9 6.9s-19.8-16.6-19.8-29.6V416H352c-30.2 0-58.7-14.2-76.8-38.4L121.6 172.8c-6-8.1-15.5-12.8-25.6-12.8H32c-17.7 0-32-14.3-32-32s14.3-32 32-32H96c30.2 0 58.7 14.2 76.8 38.4L326.4 339.2c6 8.1 15.5 12.8 25.6 12.8h32V320c0-12.9 7.8-24.6 19.8-29.6s25.7-2.2 34.9 6.9l64 64c6 6 9.4 14.1 9.4 22.6s-3.4 16.6-9.4 22.6l-64 64z" },
  "solid:sort-amount-down": { w: 576, d: "M247 375 151 471C138 483 118 483 105 471L9 375C-3 362 -3 342 9 329C22 317 42 317 55 329L96 371V64C96 46 110 32 128 32C146 32 160 46 160 64V371L201 329C214 317 234 317 247 329C259 342 259 362 247 375ZM320 480C302 480 288 466 288 448C288 430 302 416 320 416H352C370 416 384 430 384 448C384 466 370 480 352 480H320ZM320 352C302 352 288 338 288 320C288 302 302 288 320 288H416C434 288 448 302 448 320C448 338 434 352 416 352H320ZM320 224C302 224 288 210 288 192C288 174 302 160 320 160H480C498 160 512 174 512 192C512 210 498 224 480 224H320ZM320 96C302 96 288 82 288 64C288 46 302 32 320 32H544C562 32 576 46 576 64C576 82 562 96 544 96H320Z" },
  "solid:sort-amount-up": { w: 576, d: "M151 41C138 29 118 29 105 41L9 137C-3 150 -3 170 9 183C22 195 42 195 55 183L96 141V448C96 466 110 480 128 480C146 480 160 466 160 448V141L201 183C214 195 234 195 247 183C259 170 259 150 247 137L151 41ZM320 480H352C370 480 384 466 384 448C384 430 370 416 352 416H320C302 416 288 430 288 448C288 466 302 480 320 480ZM320 352H416C434 352 448 338 448 320C448 302 434 288 416 288H320C302 288 288 302 288 320C288 338 302 352 320 352ZM320 224H480C498 224 512 210 512 192C512 174 498 160 480 160H320C302 160 288 174 288 192C288 210 302 224 320 224ZM320 96H544C562 96 576 82 576 64C576 46 562 32 544 32H320C302 32 288 46 288 64C288 82 302 96 320 96Z" },
  "solid:times": { w: 384, d: "M55 73C43 61 22 61 10 73C-3 86 -3 106 10 119L147 256L10 393C-3 406 -3 426 10 439C22 451 43 451 55 439L193 301L330 439C342 451 363 451 375 439C388 426 388 406 375 393L238 256L375 119C388 106 388 86 375 73C363 61 342 61 330 73L193 211L55 73Z" },
  "solid:trophy": { w: 512, d: "M144 0H368C395 0 416 22 415 48C415 54 415 59 415 64H464C490 64 513 86 511 114C504 218 451 275 393 304C378 313 362 319 346 323C326 352 305 367 288 375V448H352C370 448 384 462 384 480C384 498 370 512 352 512H160C143 512 128 498 128 480C128 462 143 448 160 448H224V375C208 367 188 353 169 327C151 322 131 315 111 304C57 273 8 216 1 114C-1 86 22 64 48 64H98C98 59 97 54 97 48C96 22 118 0 144 0ZM102 112H49C55 197 94 239 134 262C120 224 108 176 102 112ZM380 257C421 233 457 191 463 112H411C405 173 394 220 380 257Z" },
  "solid:user": { w: 448, d: "M224 248C290 248 344 194 344 128C344 62 290 8 224 8C158 8 104 62 104 128C104 194 158 248 224 248ZM194 304C96 304 16 384 16 482C16 499 29 512 46 512H402C419 512 432 499 432 482C432 384 352 304 254 304H194Z" },
  "solid:volume-high": { w: 640, d: "M533.6 32.5C598.5 85.2 640 165.8 640 256s-41.5 170.7-106.4 223.5c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C557.5 398.2 592 331.2 592 256s-34.5-142.2-88.7-186.3c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zM473.1 107c43.2 35.2 70.9 88.9 70.9 149s-27.7 113.8-70.9 149c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C475.3 341.3 496 301.1 496 256s-20.7-85.3-53.2-111.8c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zm-60.5 74.5C434.1 199.1 448 225.9 448 256s-13.9 56.9-35.4 74.5c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C393.1 284.4 400 271 400 256s-6.9-28.4-17.7-37.3c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zM301.1 34.8C312.6 40 320 51.4 320 64V448c0 12.6-7.4 24-18.9 29.2s-25 3.1-34.4-5.3L131.8 352H64c-35.3 0-64-28.7-64-64V224c0-35.3 28.7-64 64-64h67.8L266.7 40.1c9.4-8.4 22.9-10.4 34.4-5.3z" },
  "solid:volume-xmark": { w: 576, d: "M301.1 34.8C312.6 40 320 51.4 320 64V448c0 12.6-7.4 24-18.9 29.2s-25 3.1-34.4-5.3L131.8 352H64c-35.3 0-64-28.7-64-64V224c0-35.3 28.7-64 64-64h67.8L266.7 40.1c9.4-8.4 22.9-10.4 34.4-5.3zM425 167l55 55 55-55c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9l-55 55 55 55c9.4 9.4 9.4 24.6 0 33.9s-24.6 9.4-33.9 0l-55-55-55 55c-9.4 9.4-24.6 9.4-33.9 0s-9.4-24.6 0-33.9l55-55-55-55c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.4 33.9 0z" },
  "solid:xmark": { w: 384, d: "M55 73C43 61 22 61 10 73C-3 86 -3 106 10 119L147 256L10 393C-3 406 -3 426 10 439C22 451 43 451 55 439L193 301L330 439C342 451 363 451 375 439C388 426 388 406 375 393L238 256L375 119C388 106 388 86 375 73C363 61 342 61 330 73L193 211L55 73Z" }
};
const STYLE_PREFIX_MAP = {
  fas: "solid",
  "fa-solid": "solid",
  far: "regular",
  "fa-regular": "regular",
  fab: "brands",
  "fa-brands": "brands"
};
const UTILITY_CLASSES = /* @__PURE__ */ new Set(["fa-fw", "fa-spin", "fa-pulse"]);
function escapeHtmlAttr(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function resolveIcon(spec) {
  const tokens = String(spec || "").trim().split(/\s+/).filter(Boolean);
  let style = "solid";
  let iconName = "";
  const extraClasses = [];
  for (const token of tokens) {
    if (token in STYLE_PREFIX_MAP) {
      style = STYLE_PREFIX_MAP[token];
    } else if (UTILITY_CLASSES.has(token)) {
      extraClasses.push(token);
    } else if (token.startsWith("fa-") && !iconName) {
      iconName = token.slice(3);
    } else if (!token.startsWith("fa-") && !iconName) {
      iconName = token;
    } else {
      extraClasses.push(token);
    }
  }
  const key = `${style}:${iconName}`;
  const glyph = ICONS[key];
  if (!glyph) {
    throw new Error(`Unknown inline SVG icon requested: "${spec}" (resolved key: "${key}")`);
  }
  const widthEm = Number((glyph.w / 512).toFixed(4)).toString();
  return {
    key,
    style,
    iconName,
    w: glyph.w,
    d: glyph.d,
    widthEm,
    extraClasses
  };
}
function renderIconHtml(spec, extraClass = "", styleAttr = "") {
  const resolved = resolveIcon(spec);
  const classes = [
    "site-icon",
    `fa-${resolved.iconName}`,
    ...resolved.extraClasses,
    ...String(extraClass || "").trim().split(/\s+/).filter(Boolean)
  ];
  const stylePart = styleAttr ? ` style="${escapeHtmlAttr(styleAttr)}"` : "";
  return `<i class="${escapeHtmlAttr(classes.join(" "))}"${stylePart} aria-hidden="true"><svg viewBox="0 0 ${resolved.w} 512" width="${resolved.widthEm}em" height="1em" fill="currentColor" focusable="false" aria-hidden="true"><path d="${escapeHtmlAttr(resolved.d)}"/></svg></i>`;
}

const excluded = new Set(['pre', 'script', 'style', 'noscript', 'template', 'svg', 'nav']);

/** Count article prose before code toolbars and the page's table of contents are added.
 * @param {import('hast').Root} tree
 */
function estimateReadingTime(tree) {
  let han = 0;
  let words = 0;
  let formulas = 0;

  /** @param {import('hast').Root | import('hast').RootContent} node */
  function visit(node) {
    if (node.type === 'text') {
      han += node.value.match(/\p{Script=Han}/gu)?.length ?? 0;
      words += node.value.match(/[\p{Script=Latin}\p{N}]+(?:[-_'’][\p{Script=Latin}\p{N}]+)*/gu)?.length ?? 0;
      return;
    }
    if (node.type === 'element') {
      const classes = Array.isArray(node.properties.className) ? node.properties.className : [];
      if (excluded.has(node.tagName) || node.properties.hidden || classes.includes('katex-mathml')) return;
      // A display formula wraps a second .katex span containing both MathML and HTML.
      if (node.tagName === 'math' || classes.includes('katex') || classes.includes('katex-display') || classes.includes('katex-error')) {
        formulas++;
        return;
      }
    }
    if ('children' in node) node.children.forEach(visit);
  }

  visit(tree);
  // Budget three Chinese character-equivalents for a glance at each formula.
  const chineseUnits = han + formulas * 3;
  return {
    wordCount: chineseUnits + words,
    readingMinutes: Math.max(1, Math.round(chineseUnits / 400 + words / 220)),
  };
}

const require$2 = createRequire(import.meta.url);
const PROJECT_ROOT$1 = path.resolve(process.cwd());
const SOURCE_ROOT = path.join(PROJECT_ROOT$1, "source");
const { readImageDimensions } = require$2(path.join(PROJECT_ROOT$1, "scripts/lib/image-intrinsics.js"));
function escapeHtmlText(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function preprocessMathDelimiters(source) {
  const lines = source.split(/\r?\n/);
  let inCodeFence = false;
  const transformOutsideInlineCode = (line, fn) => line.split(/(`[^`]*`)/g).map((part, idx) => idx % 2 === 1 ? part : fn(part)).join("");
  return lines.map((line) => {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      return line;
    }
    if (inCodeFence) return line;
    return transformOutsideInlineCode(line, (segment) => {
      let out = segment.replace(/\\\((.+?)\\\)/g, (_m, inner) => `$${inner.trim()}$`).replace(/\\\[(.+?)\\\]/g, (_m, inner) => `$$${inner.trim()}$$`);
      const isStandaloneDisplayLine = /^\s*\$\$[\s\S]*\$\$\s*$/.test(out) || /^\s*\$\$\s*$/.test(out);
      if (!isStandaloneDisplayLine && out.includes("$$")) {
        out = out.replace(/(?<!\\)\$\$/g, "$");
      }
      return out;
    });
  }).join("\n");
}
function normalizeCodeFences(source) {
  return source.replace(/^(\s*```)([^\r\n]*)$/gm, (_full, fence, info) => {
    const trimmed = info.trim();
    if (!trimmed) return fence;
    const lang = trimmed.split(/\s+/)[0].toLowerCase();
    const safeLang = lang === "text" || lang === "plain" || lang === "plaintext" ? "text" : Object.prototype.hasOwnProperty.call(bundledLanguages, lang) ? lang : "text";
    return `${fence}${safeLang}`;
  });
}
function buildTocTreeHtml(headings) {
  if (!headings.length) return "";
  const rootNodes = [];
  const stack = [];
  for (const heading of headings) {
    const node = { heading, children: [] };
    while (stack.length && stack[stack.length - 1].heading.depth >= heading.depth) {
      stack.pop();
    }
    if (stack.length) {
      stack[stack.length - 1].children.push(node);
    } else {
      rootNodes.push(node);
    }
    stack.push(node);
  }
  const renderNodes = (nodes, isRoot) => {
    if (!nodes.length) return "";
    const listClass = isRoot ? "toc" : "toc-child";
    const items = nodes.map((node) => {
      const href = `#${encodeURIComponent(node.heading.id)}`;
      const childrenHtml = renderNodes(node.children, false);
      return `<li class="toc-item toc-level-${node.heading.depth}"><a class="toc-link" href="${href}"><span class="toc-text">${escapeHtmlText(node.heading.text)}</span></a>` + childrenHtml + "</li>";
    }).join("");
    return `<ol class="${listClass}">${items}</ol>`;
  };
  return renderNodes(rootNodes, true);
}
function extractHeadingsAndAnnotate() {
  const headingsSymbol = Symbol.for("wentao.headings");
  return (tree, file) => {
    let hasBodyH1 = false;
    const detectH1 = (node) => {
      if (hasBodyH1) return;
      if (node.type === "element" && node.tagName === "h1") {
        hasBodyH1 = true;
        return;
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          if (child && typeof child === "object") detectH1(child);
        }
      }
    };
    if (tree && typeof tree === "object") detectH1(tree);
    const headings = [];
    const visit = (node) => {
      if (node.type === "element" && /^h[1-6]$/.test(String(node.tagName || ""))) {
        let depth = Number(String(node.tagName).slice(1));
        if (hasBodyH1) {
          depth = Math.min(6, depth + 1);
          node.tagName = `h${depth}`;
        }
        const props = node.properties || {};
        const id = String(props.id || "").trim();
        const text = extractNodeText(node).trim();
        if (id && text) {
          headings.push({ depth, id, text });
        }
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          if (child && typeof child === "object") visit(child);
        }
      }
    };
    if (tree && typeof tree === "object") visit(tree);
    file.data[headingsSymbol] = headings;
    file.data.headings = headings;
  };
}
function extractNodeText(node) {
  if (node.type === "text") return String(node.value || "");
  if (!Array.isArray(node.children)) return "";
  return node.children.map((child) => child && typeof child === "object" ? extractNodeText(child) : "").join("");
}
const recordReadingTime = () => (tree, file) => {
  file.data.reading = estimateReadingTime(tree);
};
const frameArticlePhotos = () => (tree) => {
  function visit(parent) {
    parent.children.forEach((child, index) => {
      if (child.type !== "element") return;
      const { tagName, properties } = child;
      if (tagName === "picture" || tagName === "svg" || String(properties.className).split(/[,\s]+/).includes("swiper-slide")) return;
      if (tagName !== "img") {
        visit(child);
      } else if (/\.(?:webp|jpe?g|avif)(?:$|[?#])/i.test(String(properties.src)) && !(Number(properties.width) > 0 && Number(properties.width) <= 64)) {
        parent.children[index] = {
          type: "element",
          tagName: "span",
          properties: { className: ["article-photo-frame"] },
          children: [child]
        };
      }
    });
  }
  visit(tree);
};
const processorPromise = Promise.resolve(
  unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkRehype, { allowDangerousHtml: true }).use(rehypeRaw).use(rehypeSlug).use(extractHeadingsAndAnnotate).use(rehypeKatex, { strict: false, throwOnError: false }).use(recordReadingTime).use(frameArticlePhotos).use(rehypeShiki, {
    themes: {
      light: "github-light",
      dark: "github-dark"
    },
    defaultColor: "light",
    colorReplacements: {
      "github-light": {
        "#24292e": "#332f2a",
        "#d73a49": "#88402f",
        "#e36209": "#79502d",
        "#6f42c1": "#51476d",
        "#005cc5": "#31546c",
        "#032f62": "#3b5b48",
        "#6a737d": "#686156"
      },
      "github-dark": {
        "#e1e4e8": "#ddd6ca",
        "#f97583": "#df8370",
        "#ffab70": "#d9a473",
        "#b392f0": "#b9a6dc",
        "#79b8ff": "#8db4d1",
        "#9ecbff": "#92bc9f",
        "#6a737d": "#8e867a"
      }
    },
    fallbackLanguage: "text",
    addLanguageClass: true
  }).use(rehypeStringify, { allowDangerousHtml: true })
);
function wrapTablesAndCodeBlocks(html) {
  const withCodeChrome = html.replace(
    /<pre\b([^>]*\bclass="[^"]*\bshiki\b[^"]*"[^>]*)>([\s\S]*?)<\/pre>/gi,
    (_full, attrs, inner) => {
      const langMatch = attrs.match(/\blanguage-([a-z0-9_+-]+)/i) || inner.match(/<code\b[^>]*\bclass="[^"]*\blanguage-([a-z0-9_+-]+)/i);
      const lang = (langMatch?.[1] || "code").toUpperCase();
      return `<figure class="highlight ${lang.toLowerCase()}"><div class="highlight-tools"><span class="code-lang">${escapeHtmlText(lang)}</span><button type="button" class="copy-button" aria-label="复制代码" title="复制代码">${renderIconHtml("fas fa-paste")}<span class="copy-button__label">复制</span></button></div><pre${attrs}>${inner}</pre></figure>`;
    }
  );
  return withCodeChrome.replace(/<table>([\s\S]*?)<\/table>/gi, '<div class="table-wrap"><table>$1</table></div>');
}
function decorateArticleImages(html, slug, postUrlPath) {
  const assetRoot = path.resolve(SOURCE_ROOT, "_posts", slug);
  const baseUrl = new URL(postUrlPath, "https://wentao2297.github.io");
  let imgIndex = 0;
  return html.replace(/<img\b[^>]*>/gi, (original) => {
    let tag = original;
    const isFirst = imgIndex++ === 0;
    const desiredLoading = slug === "STM32" && isFirst ? "eager" : "lazy";
    if (/\bloading\s*=/i.test(tag)) {
      if (slug === "STM32" && isFirst) {
        tag = tag.replace(/\bloading\s*=\s*(["'])[^"']*\1/i, 'loading="eager"');
      }
    } else {
      tag = tag.replace(/(\s*\/?>)$/, ` loading="${desiredLoading}"$1`);
    }
    if (!/\bdecoding\s*=/i.test(tag)) {
      tag = tag.replace(/(\s*\/?>)$/, ' decoding="async"$1');
    }
    if (/\s(?:width|height)\s*=/i.test(tag)) return tag;
    const srcMatch = tag.match(/\bsrc\s*=\s*(["'])([^"']+)\1/i);
    if (!srcMatch) return tag;
    try {
      const imageUrl = new URL(srcMatch[2], baseUrl);
      if (imageUrl.origin !== baseUrl.origin) return tag;
      const decodedPathname = decodeURIComponent(imageUrl.pathname);
      if (!/\.(?:png|webp)$/i.test(decodedPathname)) return tag;
      const file = decodedPathname.startsWith(postUrlPath) ? path.resolve(assetRoot, decodedPathname.slice(postUrlPath.length)) : path.resolve(SOURCE_ROOT, `.${decodedPathname}`);
      if (!file.startsWith(SOURCE_ROOT + path.sep) || !fs.existsSync(file)) return tag;
      const size = readImageDimensions(file);
      if (size) {
        tag = tag.replace(
          /(\s*\/?>)$/,
          ` width="${size.width}" height="${size.height}" data-article-intrinsic$1`
        );
      }
    } catch {
    }
    return tag;
  });
}
async function renderPostMarkdown(rawMarkdown, slug, postUrlPath) {
  const prepared = normalizeCodeFences(preprocessMathDelimiters(rawMarkdown));
  const processor = await processorPromise;
  const vfile = await processor.process(prepared);
  const headings = Array.isArray(vfile.data.headings) ? vfile.data.headings : [];
  const rawHtml = String(vfile);
  const withChrome = wrapTablesAndCodeBlocks(rawHtml);
  const html = decorateArticleImages(withChrome, slug, postUrlPath);
  const hasMath = /class="katex(?:-display)?[\s"]/.test(html);
  const hasCode = /<figure\s+class="highlight\b/.test(html);
  return {
    html,
    reading: vfile.data.reading,
    tocHtml: buildTocTreeHtml(headings),
    headings,
    hasMath,
    hasCode
  };
}

const require$1 = createRequire(import.meta.url);
const PROJECT_ROOT = path.resolve(process.cwd());
const { stripHtmlToText } = require$1(path.join(PROJECT_ROOT, "scripts/lib/search-index.js"));
let cachedPostsPromise = null;
let cachedPostsSignature = "";
function getPostsSignature() {
  const postsDir = path.join(PROJECT_ROOT, "source/_posts");
  try {
    const entries = fs.readdirSync(postsDir).filter((name) => name.endsWith(".md")).sort();
    return entries.map((name) => {
      const stat = fs.statSync(path.join(postsDir, name));
      return `${name}:${stat.size}:${Math.trunc(stat.mtimeMs)}`;
    }).join("|");
  } catch {
    return "";
  }
}
function getPostCount() {
  return readPostFileEntries(PROJECT_ROOT).length;
}
async function buildAllPosts() {
  const entries = readPostFileEntries(PROJECT_ROOT);
  const renderedPosts = await Promise.all(
    entries.map(async (entry) => {
      const rendered = await renderPostMarkdown(entry.content, entry.slug, entry.urlPath);
      const section = String(entry.data.section || "").trim();
      const sectionLabel = section && SITE_CONFIG.contentSections[section] || section;
      const plainText = stripHtmlToText(rendered.html);
      const isUpdated = entry.updatedInfo.dateStr !== entry.dateInfo.dateStr;
      const description = String(entry.data.description || "").trim() || plainText.slice(0, 150);
      const excerpt = description.replace(/\s+/g, " ").trim().slice(0, 150);
      const rawBgm = typeof entry.data.bgm === "string" || typeof entry.data.bgm === "number" ? String(entry.data.bgm).trim() : "";
      const bgm = rawBgm || void 0;
      const post = {
        slug: entry.slug,
        title: String(entry.data.title || entry.slug).trim(),
        description,
        section,
        sectionLabel,
        urlPath: entry.urlPath,
        dateInfo: entry.dateInfo,
        updatedInfo: entry.updatedInfo,
        topImg: entry.data.top_img === true,
        cover: String(entry.data.cover || "").trim(),
        mathjax: Boolean(entry.data.mathjax),
        autodrivingSwiper: Boolean(entry.data.autodriving_swiper),
        comments: entry.data.comments !== false,
        copyright: entry.data.copyright !== false,
        aside: entry.data.aside !== false,
        tocNumber: typeof entry.data.toc_number === "boolean" ? entry.data.toc_number : void 0,
        tocExpand: typeof entry.data.toc_expand === "boolean" ? entry.data.toc_expand : void 0,
        tocSimple: typeof entry.data.toc_style_simple === "boolean" ? entry.data.toc_style_simple : void 0,
        html: rendered.html,
        plainText,
        excerpt,
        wordCount: rendered.reading.wordCount,
        readingMinutes: rendered.reading.readingMinutes,
        isUpdated,
        tocHtml: rendered.tocHtml,
        headings: rendered.headings,
        hasMath: rendered.hasMath,
        hasCode: rendered.hasCode,
        ...bgm ? { bgm } : {},
        prev: null,
        next: null
      };
      return post;
    })
  );
  const toSummary = (p) => p ? {
    slug: p.slug,
    title: p.title,
    description: p.description,
    section: p.section,
    sectionLabel: p.sectionLabel,
    urlPath: p.urlPath,
    dateInfo: p.dateInfo,
    updatedInfo: p.updatedInfo,
    topImg: p.topImg,
    cover: p.cover,
    mathjax: p.mathjax,
    autodrivingSwiper: p.autodrivingSwiper,
    comments: p.comments,
    copyright: p.copyright,
    aside: p.aside,
    tocNumber: p.tocNumber,
    tocExpand: p.tocExpand,
    tocSimple: p.tocSimple
  } : null;
  renderedPosts.forEach((post, index) => {
    post.prev = toSummary(renderedPosts[index + 1]);
    post.next = toSummary(renderedPosts[index - 1]);
  });
  return renderedPosts;
}
function getAllPosts() {
  if (process.env.NODE_ENV === "development") {
    const signature = getPostsSignature();
    if (!cachedPostsPromise || signature !== cachedPostsSignature) {
      cachedPostsSignature = signature;
      cachedPostsPromise = buildAllPosts();
    }
    return cachedPostsPromise;
  }
  if (!cachedPostsPromise) {
    cachedPostsPromise = buildAllPosts();
  }
  return cachedPostsPromise;
}

export { getPostCount as a, getAllPosts as g, resolveIcon as r };
