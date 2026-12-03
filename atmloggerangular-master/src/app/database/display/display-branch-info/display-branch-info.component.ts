import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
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
import { BranchWithName } from 'src/app/model/branchWithName';
import { BranchFilters, BranchService } from 'src/app/shared/branch.service';
import { LoggedCallFilters } from 'src/app/shared/logged-call.service';

@Component({
  selector: 'app-display-branch-info',
  templateUrl: './display-branch-info.component.html',
  styleUrls: ['./display-branch-info.component.css'],
})
export class DisplayBranchInfoComponent implements OnInit {
  public branchDisplayForm!: FormGroup;
  protected isClicked: boolean = false;
  public loading: boolean = true;
  public error: string = '';
  public branches: BranchWithName[] = [];

  protected solId = new FormControl('', { nonNullable: true });
  protected branchName = new FormControl('', { nonNullable: true });
  protected branchAddress = new FormControl('', { nonNullable: true });
  protected area = new FormControl('', { nonNullable: true });
  protected state = new FormControl('', { nonNullable: true });

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    protected router: Router,
    private branchService: BranchService,
  ) {}

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnInit(): void {
    combineLatest([
      this.solId.valueChanges.pipe(startWith(this.solId.value)),
      this.branchName.valueChanges.pipe(
        startWith(this.branchName.value.toUpperCase()),
      ),
      this.branchAddress.valueChanges.pipe(
        startWith(this.branchAddress.value.toUpperCase()),
      ),
      this.area.valueChanges.pipe(startWith(this.area.value.toUpperCase())),
      this.state.valueChanges.pipe(startWith(this.state.value.toUpperCase())),
    ])
      .pipe(
        debounceTime(400),
        map(
          ([solId, branchName, branchAddress, area, state]): BranchFilters => ({
            solId: (solId ?? '').trim(),
            branchName: (branchName ?? '').trim(),
            branchAddress: (branchAddress ?? '').trim(),
            area: (area ?? '').trim(),
            state: (state ?? '').trim(),
          }),
        ),
        distinctUntilChanged(
          (a, b) =>
            a.solId === b.solId &&
            a.branchName === b.branchName &&
            a.branchAddress === b.branchAddress &&
            a.area === b.area &&
            a.state === b.state,
        ),
        tap(() => {
          this.loading = true;
          this.error = '';
        }),
        switchMap((filters) =>
          this.branchService.findAllBranchesWithNames(filters).pipe(
            catchError((err) => {
              console.error('Error:', err);
              this.error = 'Error loading calls.';
              return of([] as BranchWithName[]);
            }),
          ),
        ),
        takeUntil(this.destroy$),
      )
      .subscribe((data) => {
        this.branches = data;
        this.loading = false;
      });
  }

  /** The filters currently entered in the form. */
  private currentFilters(): BranchFilters {
    return {
      solId: this.solId.value.trim(),
      branchName: this.branchName.value.trim(),
      branchAddress: this.branchAddress.value.trim(),
      area: this.area.value.trim(),
      state: this.state.value.trim(),
    };
  }

  loadBranchesWithNames(): void {
    this.loading = true;
    this.error = '';
    this.branchService
      .findAllBranchesWithNames(this.currentFilters())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          this.branches = data;
          this.loading = false;
        },
        error: (error) => {
          this.error = 'Error loading branches with region names.';
          this.loading = false;
          console.error('Error:', error);
        },
        complete: () => {
          console.log('Finished with all branches with region names.');
        },
      });
  }

  /** Clears every filter; the stream then reloads all calls. */
  clear(): void {
    this.solId.setValue('');
    this.branchName.setValue('');
    this.branchAddress.setValue('');
    this.area.setValue('');
    this.state.setValue('');
  }

  protected get hasFilters(): boolean {
    return !!(
      this.solId.value ||
      this.branchName.value ||
      this.branchAddress.value ||
      this.area.value ||
      this.state.value
    );
  }
}
