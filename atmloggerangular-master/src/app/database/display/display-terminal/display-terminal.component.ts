import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormControl } from '@angular/forms';
import { Router } from '@angular/router';
import {
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  of,
  startWith,
  Subject,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';
import { TerminalObject } from 'src/app/model/terminalObject';
import {
  TerminalFilters,
  TerminalService,
} from 'src/app/shared/terminal.service';
//import { VendorService } from 'src/app/shared/vendor.service';

@Component({
  selector: 'app-display-terminal',
  templateUrl: './display-terminal.component.html',
  styleUrls: ['./display-terminal.component.css'],
})
export class DisplayTerminalComponent implements OnInit {
  terminalObjects: TerminalObject[] = [];
  loading: boolean = true;
  error: string = '';

  protected searchByTerminalId = new FormControl('1070', { nonNullable: true });
  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    protected router: Router,
    private terminalService: TerminalService,
  ) {}

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnInit(): void {
    combineLatest([
      this.searchByTerminalId.valueChanges.pipe(
        startWith(this.searchByTerminalId.value),
      ),
    ])
      .pipe(
        debounceTime(400),
        map(
          ([terminalId]): TerminalFilters => ({
            terminalId: (terminalId ?? '').trim(),
          }),
        ),
        distinctUntilChanged(
          (a, b) => a.terminalId === b.terminalId,
        ),
        // Block requests with an invalid date range
        filter((filters) => {
          return true;
        }),
        tap(() => {
          this.loading = true;
          this.error = '';
        }),
        switchMap((filters) =>
          this.terminalService.getAllTerminalWithNames(filters).pipe(
            catchError((err) => {
              console.error('Error:', err);
              this.error = 'Error loading calls.';
              return of([] as TerminalObject[]);
            }),
          ),
        ),
        takeUntil(this.destroy$),
      )
      .subscribe((data) => {
        this.terminalObjects = data;
        this.loading = false;
      });
  }

  /** The filters currently entered in the form. */
  private currentFilters(): TerminalFilters {
    return {
      terminalId: this.searchByTerminalId.value.trim(),
    };
  }

  loadTerminalswNames(): void {
    this.loading = true;
    this.terminalService
      .getAllTerminalWithNames(this.currentFilters())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          this.terminalObjects = data;
          this.loading = false;
        },
        error: (error) => {
          this.error = 'Error loading terminals with names';
          this.loading = false;
          console.error('Error:', error);
        },
        complete: () => {
          console.log('Finished with all terminals with names.');
        },
      });
  }

  clear(): void {
    this.searchByTerminalId.setValue('1070');
  }

  protected get hasFilters(): boolean {
    return !!this.searchByTerminalId.value;
  }
}
