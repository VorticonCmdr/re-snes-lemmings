/* SnesJs by angelo_wf (MIT), APU modules combined for ES module use. See LICENSE.txt. */
const clearArray = a => a.fill(0), log = console.warn, getByteRep = x => x.toString(16)

const Spc = (function() {

  // indexes in register arrays
  const A = 0;
  const X = 1;
  const Y = 2;
  const SP = 3;
  const PC = 0;

  const IMP = 0;
  const REL = 1;
  const DP = 2;
  const DPR = 3;
  const ABS = 4;
  const IND = 5;
  const IDX = 6;
  const IMM = 7;
  const DPX = 8;
  const ABX = 9;
  const ABY = 10;
  const IDY = 11;
  const DD = 12;
  const II = 13;
  const DI = 14;
  const DPY = 15;
  const ABB = 16;
  const DXR = 17;
  const IAX = 18;
  const IPI = 19;

  return function(mem) {

    this.mem = mem;

    this.r = new Uint8Array(4);
    this.br = new Uint16Array(1);

    this.modes = [
      IMP, IMP, DP , DPR, DP , ABS, IND, IDX, IMM, DD , ABB, DP , ABS, IMP, ABS, IMP,
      REL, IMP, DP , DPR, DPX, ABX, ABY, IDY, DI , II , DP , DPX, IMP, IMP, ABS, IAX,
      IMP, IMP, DP , DPR, DP , ABS, IND, IDX, IMM, DD , ABB, DP , ABS, IMP, DPR, REL,
      REL, IMP, DP , DPR, DPX, ABX, ABY, IDY, DI , II , DP , DPX, IMP, IMP, DP , ABS,
      IMP, IMP, DP , DPR, DP , ABS, IND, IDX, IMM, DD , ABB, DP , ABS, IMP, ABS, DP ,
      REL, IMP, DP , DPR, DPX, ABX, ABY, IDY, DI , II , DP , DPX, IMP, IMP, ABS, ABS,
      IMP, IMP, DP , DPR, DP , ABS, IND, IDX, IMM, DD , ABB, DP , ABS, IMP, DPR, IMP,
      REL, IMP, DP , DPR, DPX, ABX, ABY, IDY, DI , II , DP , DPX, IMP, IMP, DP , IMP,
      IMP, IMP, DP , DPR, DP , ABS, IND, IDX, IMM, DD , ABB, DP , ABS, IMM, IMP, DI ,
      REL, IMP, DP , DPR, DPX, ABX, ABY, IDY, DI , II , DP , DPX, IMP, IMP, IMP, IMP,
      IMP, IMP, DP , DPR, DP , ABS, IND, IDX, IMM, DD , ABB, DP , ABS, IMM, IMP, IPI,
      REL, IMP, DP , DPR, DPX, ABX, ABY, IDY, DI , II , DP , DPX, IMP, IMP, IMP, IPI,
      IMP, IMP, DP , DPR, DP , ABS, IND, IDX, IMM, ABS, ABB, DP , ABS, IMM, IMP, IMP,
      REL, IMP, DP , DPR, DPX, ABX, ABY, IDY, DP , DPY, DP , DPX, IMP, IMP, DXR, IMP,
      IMP, IMP, DP , DPR, DP , ABS, IND, IDX, IMM, ABS, ABB, DP , ABS, IMP, IMP, IMP,
      REL, IMP, DP , DPR, DPX, ABX, ABY, IDY, DP , DPY, DD , DPX, IMP, IMP, REL, IMP
    ];

    this.cycles = [
      2, 8, 4, 5, 3, 4, 3, 6, 2, 6, 5, 4, 5, 4, 6, 8,
      2, 8, 4, 5, 4, 5, 5, 6, 5, 5, 6, 5, 2, 2, 4, 6,
      2, 8, 4, 5, 3, 4, 3, 6, 2, 6, 5, 4, 5, 4, 5, 4,
      2, 8, 4, 5, 4, 5, 5, 6, 5, 5, 6, 5, 2, 2, 3, 8,
      2, 8, 4, 5, 3, 4, 3, 6, 2, 6, 4, 4, 5, 4, 6, 6,
      2, 8, 4, 5, 4, 5, 5, 6, 5, 5, 4, 5, 2, 2, 4, 3,
      2, 8, 4, 5, 3, 4, 3, 6, 2, 6, 4, 4, 5, 4, 5, 5,
      2, 8, 4, 5, 4, 5, 5, 6, 5, 5, 5, 5, 2, 2, 3, 6,
      2, 8, 4, 5, 3, 4, 3, 6, 2, 6, 5, 4, 5, 2, 4, 5,
      2, 8, 4, 5, 4, 5, 5, 6, 5, 5, 5, 5, 2, 2, 12,5,
      2, 8, 4, 5, 3, 4, 3, 6, 2, 6, 4, 4, 5, 2, 4, 4,
      2, 8, 4, 5, 4, 5, 5, 6, 5, 5, 5, 5, 2, 2, 3, 4,
      2, 8, 4, 5, 4, 5, 4, 7, 2, 5, 6, 4, 5, 2, 4, 9,
      2, 8, 4, 5, 5, 6, 6, 7, 4, 5, 5, 5, 2, 2, 6, 3,
      2, 8, 4, 5, 3, 4, 3, 6, 2, 4, 5, 3, 4, 3, 4, 3,
      2, 8, 4, 5, 4, 5, 5, 6, 3, 4, 5, 4, 2, 2, 4, 3
    ];

    // function map is at bottom

    this.reset = function() {

      this.r[A] = 0;
      this.r[X] = 0;
      this.r[Y] = 0;
      this.r[SP] = 0;

      if(this.mem.read) {
        this.br[PC] = this.mem.read(0xfffe) | (this.mem.read(0xffff) << 8);
      } else {
        // if read not defined yet
        this.br[PC] = 0;
      }

      // flags
      this.n = false;
      this.v = false;
      this.p = false;
      this.b = false;
      this.h = false;
      this.i = false;
      this.z = false;
      this.c = false;

      this.cyclesLeft = 7; // a guess
    }
    this.reset();

    this.cycle = function() {
      if(this.cyclesLeft === 0) {
        // the spc in the snes does not have interrupts,
        // so no checking is needed
        let instr = this.mem.read(this.br[PC]++);
        let mode = this.modes[instr];
        this.cyclesLeft = this.cycles[instr];

        try {
          let eff = this.getAdr(mode);
          this.functions[instr].call(this, eff[0], eff[1], instr);
        } catch(e) {
          log("Error with opcode " + getByteRep(instr) + ": " + e);
        }
      }
      this.cyclesLeft--;
    }

    this.getP = function() {
      let value = 0;
      value |= this.n ? 0x80 : 0;
      value |= this.v ? 0x40 : 0;
      value |= this.p ? 0x20 : 0;
      value |= this.b ? 0x10 : 0;
      value |= this.h ? 0x08 : 0;
      value |= this.i ? 0x04 : 0;
      value |= this.z ? 0x02 : 0;
      value |= this.c ? 0x01 : 0;
      return value;
    }

    this.setP = function(value) {
      this.n = (value & 0x80) > 0;
      this.v = (value & 0x40) > 0;
      this.p = (value & 0x20) > 0;
      this.b = (value & 0x10) > 0;
      this.h = (value & 0x08) > 0;
      this.i = (value & 0x04) > 0;
      this.z = (value & 0x02) > 0;
      this.c = (value & 0x01) > 0;
    }

    this.setZandN = function(val) {
      val &= 0xff;
      this.n = val > 0x7f;
      this.z = val === 0;
    }

    this.getSigned = function(val) {
      if(val > 127) {
        return -(256 - val);
      }
      return val;
    }

    this.doBranch = function(check, rel) {
      if(check) {
        this.br[PC] += rel;
        // taken branch: 2 extra cycles
        this.cyclesLeft += 2;
      }
    }

    this.push = function(value) {
      this.mem.write(this.r[SP] | 0x100, value);
      this.r[SP]--;
    }

    this.pop = function() {
      this.r[SP]++;
      return this.mem.read(this.r[SP] | 0x100);
    }

    this.getAdr = function(mode) {
      switch(mode) {
        case IMP: {
          // implied
          return [0, 0];
        }
        case REL: {
          // relative
          let rel = this.mem.read(this.br[PC]++);
          return [this.getSigned(rel), 0];
        }
        case DP: {
          // direct page (with next byte for 16-bit ops)
          let adr = this.mem.read(this.br[PC]++);
          return [
            adr | (this.p ? 0x100 : 0),
            ((adr + 1) & 0xff) | (this.p ? 0x100 : 0)
          ];
        }
        case DPR: {
          // direct page, relative
          let adr = this.mem.read(this.br[PC]++);
          let rel = this.mem.read(this.br[PC]++);
          return [adr | (this.p ? 0x100 : 0), this.getSigned(rel)];
        }
        case ABS: {
          // absolute
          let adr = this.mem.read(this.br[PC]++);
          adr |= this.mem.read(this.br[PC]++) << 8;
          return [adr, 0];
        }
        case IND: {
          // indirect
          return [this.r[X] | (this.p ? 0x100 : 0), 0];
        }
        case IDX: {
          // indexed indirect direct
          let pointer = this.mem.read(this.br[PC]++);
          let adr = this.mem.read(
            ((pointer + this.r[X]) & 0xff) | (this.p ? 0x100 : 0)
          );
          adr |= this.mem.read(
            ((pointer + 1 + this.r[X]) & 0xff) | (this.p ? 0x100 : 0)
          ) << 8;
          return [adr, 0];
        }
        case IMM: {
          // immediate
          return [this.br[PC]++, 0];
        }
        case DPX: {
          // direct page indexed on x
          let adr = this.mem.read(this.br[PC]++);
          return [((adr + this.r[X]) & 0xff) | (this.p ? 0x100 : 0), 0];
        }
        case ABX: {
          // absolute indexed on x
          let adr = this.mem.read(this.br[PC]++);
          adr |= this.mem.read(this.br[PC]++) << 8;
          return [(adr + this.r[X]) & 0xffff, 0];
        }
        case ABY: {
          // absolute indexed on y
          let adr = this.mem.read(this.br[PC]++);
          adr |= this.mem.read(this.br[PC]++) << 8;
          return [(adr + this.r[Y]) & 0xffff, 0];
        }
        case IDY: {
          // indirect indexed direct
          let pointer = this.mem.read(this.br[PC]++);
          let adr = this.mem.read(pointer | (this.p ? 0x100 : 0));
          adr |= this.mem.read(
            ((pointer + 1) & 0xff) | (this.p ? 0x100 : 0)
          ) << 8;
          return [(adr + this.r[Y]) & 0xffff, 0];
        }
        case DD: {
          // direct page to direct page
          let adr = this.mem.read(this.br[PC]++);
          let adr2 = this.mem.read(this.br[PC]++);
          return [adr | (this.p ? 0x100 : 0), adr2 | (this.p ? 0x100 : 0)];
        }
        case II: {
          // indirect to indirect
          return [
            this.r[Y] | (this.p ? 0x100 : 0),
            this.r[X] | (this.p ? 0x100 : 0)
          ];
        }
        case DI: {
          // immediate to direct page
          let imm = this.br[PC]++;
          let adr = this.mem.read(this.br[PC]++);
          return [imm, adr | (this.p ? 0x100 : 0)];
        }
        case DPY: {
          // direct page indexed on y
          let adr = this.mem.read(this.br[PC]++);
          return [((adr + this.r[Y]) & 0xff) | (this.p ? 0x100 : 0), 0];
        }
        case ABB: {
          // absolute, with bit index
          let adr = this.mem.read(this.br[PC]++);
          adr |= this.mem.read(this.br[PC]++) << 8;
          return [adr & 0x1fff, adr >> 13];
        }
        case DXR: {
          // direct page indexed on x, relative
          let adr = this.mem.read(this.br[PC]++);
          let rel = this.getSigned(this.mem.read(this.br[PC]++));
          return [((adr + this.r[X]) & 0xff) | (this.p ? 0x100 : 0), rel];
        }
        case IAX: {
          // indirect absolute indexed
          let adr = this.mem.read(this.br[PC]++);
          adr |= this.mem.read(this.br[PC]++) << 8;
          let radr = this.mem.read((adr + this.r[X]) & 0xffff);
          radr |= this.mem.read((adr + this.r[X] + 1) & 0xffff) << 8;
          return [radr, 0];
        }
        case IPI: {
          // indirect post increment
          return [this.r[X]++ | (this.p ? 0x100 : 0), 0];
        }
      }
    }

    // instructions

    this.nop = function(adr, adrh, instr) {
      // do nothing
    }

    this.clrp = function(adr, adrh, instr) {
      this.p = false;
    }

    this.setp = function(adr, adrh, instr) {
      this.p = true;
    }

    this.clrc = function(adr, adrh, instr) {
      this.c = false;
    }

    this.setc = function(adr, adrh, instr) {
      this.c = true;
    }

    this.ei = function(adr, adrh, instr) {
      this.i = true;
    }

    this.di = function(adr, adrh, instr) {
      this.i = false;
    }

    this.clrv = function(adr, adrh, instr) {
      this.v = false;
      this.h = false;
    }

    this.bpl = function(adr, adrh, instr) {
      this.doBranch(!this.n, adr);
    }

    this.bmi = function(adr, adrh, instr) {
      this.doBranch(this.n, adr);
    }

    this.bvc = function(adr, adrh, instr) {
      this.doBranch(!this.v, adr);
    }

    this.bvs = function(adr, adrh, instr) {
      this.doBranch(this.v, adr);
    }

    this.bcc = function(adr, adrh, instr) {
      this.doBranch(!this.c, adr);
    }

    this.bcs = function(adr, adrh, instr) {
      this.doBranch(this.c, adr);
    }

    this.bne = function(adr, adrh, instr) {
      this.doBranch(!this.z, adr);
    }

    this.beq = function(adr, adrh, instr) {
      this.doBranch(this.z, adr);
    }

    this.tcall = function(adr, adrh, instr) {
      this.push(this.br[PC] >> 8);
      this.push(this.br[PC] & 0xff);
      let padr = 0xffc0 + ((15 - (instr >> 4)) << 1);
      this.br[PC] = this.mem.read(padr) | (this.mem.read(padr + 1) << 8);
    }

    this.set1 = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      value |= (1 << (instr >> 5));
      this.mem.write(adr, value);
    }

    this.clr1 = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      value &= ~(1 << (instr >> 5));
      this.mem.write(adr, value);
    }

    this.bbs = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      this.doBranch((value & (1 << (instr >> 5))) > 0, adrh);
    }

    this.bbc = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      this.doBranch((value & (1 << (instr >> 5))) === 0, adrh);
    }

    this.or = function(adr, adrh, instr) {
      this.r[A] |= this.mem.read(adr);
      this.setZandN(this.r[A]);
    }

    this.orm = function(adr, adrh, instr) {
      let value = this.mem.read(adrh);
      value |= this.mem.read(adr);
      this.mem.write(adrh, value);
      this.setZandN(value);
    }

    this.and = function(adr, adrh, instr) {
      this.r[A] &= this.mem.read(adr);
      this.setZandN(this.r[A]);
    }

    this.andm = function(adr, adrh, instr) {
      let value = this.mem.read(adrh);
      value &= this.mem.read(adr);
      this.mem.write(adrh, value);
      this.setZandN(value);
    }

    this.eor = function(adr, adrh, instr) {
      this.r[A] ^= this.mem.read(adr);
      this.setZandN(this.r[A]);
    }

    this.eorm = function(adr, adrh, instr) {
      let value = this.mem.read(adrh);
      value ^= this.mem.read(adr);
      this.mem.write(adrh, value);
      this.setZandN(value);
    }

    this.cmp = function(adr, adrh, instr) {
      let value = this.mem.read(adr) ^ 0xff;
      let result = this.r[A] + value + 1;
      this.c = result > 0xff;
      this.setZandN(result);
    }

    this.cmpm = function(adr, adrh, instr) {
      let value = this.mem.read(adrh);
      let result = value + (this.mem.read(adr) ^ 0xff) + 1;
      this.c = result > 0xff;
      this.setZandN(result);
    }

    this.cmpx = function(adr, adrh, instr) {
      let value = this.mem.read(adr) ^ 0xff;
      let result = this.r[X] + value + 1;
      this.c = result > 0xff;
      this.setZandN(result);
    }

    this.cmpy = function(adr, adrh, instr) {
      let value = this.mem.read(adr) ^ 0xff;
      let result = this.r[Y] + value + 1;
      this.c = result > 0xff;
      this.setZandN(result);
    }

    this.adc = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      let result = this.r[A] + value + (this.c ? 1 : 0);
      this.v = (
        (this.r[A] & 0x80) === (value & 0x80) &&
        (value & 0x80) !== (result & 0x80)
      );
      this.h = ((this.r[A] & 0xf) + (value & 0xf) + (this.c ? 1 : 0)) > 0xf;
      this.c = result > 0xff;
      this.setZandN(result);
      this.r[A] = result;
    }

    this.adcm = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      let addedTo = this.mem.read(adrh);
      let result = addedTo + value + (this.c ? 1 : 0);
      this.v = (
        (addedTo & 0x80) === (value & 0x80) &&
        (value & 0x80) !== (result & 0x80)
      );
      this.h = ((addedTo & 0xf) + (value & 0xf) + (this.c ? 1 : 0)) > 0xf;
      this.c = result > 0xff;
      this.setZandN(result);
      this.mem.write(adrh, result & 0xff);
    }

    this.sbc = function(adr, adrh, instr) {
      let value = this.mem.read(adr) ^ 0xff;
      let result = this.r[A] + value + (this.c ? 1 : 0);
      this.v = (
        (this.r[A] & 0x80) === (value & 0x80) &&
        (value & 0x80) !== (result & 0x80)
      );
      this.h = ((this.r[A] & 0xf) + (value & 0xf) + (this.c ? 1 : 0)) > 0xf;
      this.c = result > 0xff;
      this.setZandN(result);
      this.r[A] = result;
    }

    this.sbcm = function(adr, adrh, instr) {
      let value = this.mem.read(adr) ^ 0xff;
      let addedTo = this.mem.read(adrh);
      let result = addedTo + value + (this.c ? 1 : 0);
      this.v = (
        (addedTo & 0x80) === (value & 0x80) &&
        (value & 0x80) !== (result & 0x80)
      );
      this.h = ((addedTo & 0xf) + (value & 0xf) + (this.c ? 1 : 0)) > 0xf;
      this.c = result > 0xff;
      this.setZandN(result);
      this.mem.write(adrh, result & 0xff);
    }

    this.movs = function(adr, adrh, instr) {
      if(instr !== 0xaf) {
        // MOV (X+), A does not do a dummy read
        this.mem.read(adr);
      }
      this.mem.write(adr, this.r[A]);
    }

    this.movsx = function(adr, adrh, instr) {
      this.mem.read(adr);
      this.mem.write(adr, this.r[X]);
    }

    this.movsy = function(adr, adrh, instr) {
      this.mem.read(adr);
      this.mem.write(adr, this.r[Y]);
    }

    this.mov = function(adr, adrh, instr) {
      this.r[A] = this.mem.read(adr);
      this.setZandN(this.r[A]);
    }

    this.movx = function(adr, adrh, instr) {
      this.r[X] = this.mem.read(adr);
      this.setZandN(this.r[X]);
    }

    this.movy = function(adr, adrh, instr) {
      this.r[Y] = this.mem.read(adr);
      this.setZandN(this.r[Y]);
    }

    this.or1 = function(adr, adrh, instr) {
      let bit = (this.mem.read(adr) >> adrh) & 0x1;
      let result = (this.c ? 1 : 0) | bit;
      this.c = result > 0;
    }

    this.or1n = function(adr, adrh, instr) {
      let bit = (this.mem.read(adr) >> adrh) & 0x1;
      let result = (this.c ? 1 : 0) | (bit > 0 ? 0 : 1);
      this.c = result > 0;
    }

    this.and1 = function(adr, adrh, instr) {
      let bit = (this.mem.read(adr) >> adrh) & 0x1;
      let result = (this.c ? 1 : 0) & bit;
      this.c = result > 0;
    }

    this.and1n = function(adr, adrh, instr) {
      let bit = (this.mem.read(adr) >> adrh) & 0x1;
      let result = (this.c ? 1 : 0) & (bit > 0 ? 0 : 1);
      this.c = result > 0;
    }

    this.eor1 = function(adr, adrh, instr) {
      let bit = (this.mem.read(adr) >> adrh) & 0x1;
      let result = (this.c ? 1 : 0) ^ bit;
      this.c = result > 0;
    }

    this.mov1 = function(adr, adrh, instr) {
      let bit = (this.mem.read(adr) >> adrh) & 0x1;
      this.c = bit > 0;
    }

    this.mov1s = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      let bit = 1 << adrh;
      value = this.c ? (value | bit) : (value & ~bit);
      this.mem.write(adr, value);
    }

    this.not1 = function(adr, adrh, instr) {
      let bit = 1 << adrh;
      let value = this.mem.read(adr) ^ bit;
      this.mem.write(adr, value);
    }

    this.decw = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      value |= this.mem.read(adrh) << 8;
      value = (value - 1) & 0xffff;
      this.z = value === 0;
      this.n = (value & 0x8000) > 0;
      this.mem.write(adr, value & 0xff);
      this.mem.write(adrh, value >> 8);
    }

    this.incw = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      value |= this.mem.read(adrh) << 8;
      value = (value + 1) & 0xffff;
      this.z = value === 0;
      this.n = (value & 0x8000) > 0;
      this.mem.write(adr, value & 0xff);
      this.mem.write(adrh, value >> 8);
    }

    this.cmpw = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      value |= this.mem.read(adrh) << 8;
      let addTo = (this.r[Y] << 8) | this.r[A];
      let result = addTo + (value ^ 0xffff) + 1;
      this.z = (result & 0xffff) === 0;
      this.n = (result & 0x8000) > 0;
      this.c = result > 0xffff;
    }

    this.addw = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      value |= this.mem.read(adrh) << 8;
      let addTo = (this.r[Y] << 8) | this.r[A];
      let result = addTo + value;
      this.z = (result & 0xffff) === 0;
      this.n = (result & 0x8000) > 0;
      this.c = result > 0xffff;
      this.v = (
        (addTo & 0x8000) === (value & 0x8000) &&
        (value & 0x8000) !== (result & 0x8000)
      );
      this.h = ((addTo & 0xfff) + (value & 0xfff)) > 0x0fff;
      this.r[A] = result & 0xff;
      this.r[Y] = (result & 0xff00) >> 8;
    }

    this.subw = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      value |= this.mem.read(adrh) << 8;
      value ^= 0xffff;
      let addTo = (this.r[Y] << 8) | this.r[A];
      let result = addTo + value + 1;
      this.z = (result & 0xffff) === 0;
      this.n = (result & 0x8000) > 0;
      this.c = result > 0xffff;
      this.v = (
        (addTo & 0x8000) === (value & 0x8000) &&
        (value & 0x8000) !== (result & 0x8000)
      );
      this.h = ((addTo & 0xfff) + (value & 0xfff) + 1) > 0xfff;
      this.r[A] = result & 0xff;
      this.r[Y] = (result & 0xff00) >> 8;
    }

    this.movw = function(adr, adrh, instr) {
      this.r[A] = this.mem.read(adr);
      this.r[Y] = this.mem.read(adrh);
      this.z = this.r[A] === 0 && this.r[Y] === 0;
      this.n = (this.r[Y] & 0x80) > 0;
    }

    this.movws = function(adr, adrh, instr) {
      this.mem.read(adr);
      this.mem.write(adr, this.r[A]);
      this.mem.write(adrh, this.r[Y]);
    }

    this.movm = function(adr, adrh, instr) {
      if(instr === 0x8f) {
        // MOV $dd, #$ii does a dummy read, MOV $dd, $dd does not
        this.mem.read(adrh);
      }
      this.mem.write(adrh, this.mem.read(adr));
    }

    this.asl = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      this.c = (value & 0x80) > 0;
      value <<= 1;
      this.setZandN(value);
      this.mem.write(adr, value & 0xff);
    }

    this.asla = function(adr, adrh, instr) {
      this.c = (this.r[A] & 0x80) > 0;
      this.r[A] <<= 1;
      this.setZandN(this.r[A]);
    }

    this.rol = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      let carry = (value & 0x80) > 0;
      value = (value << 1) | (this.c ? 1 : 0);
      this.c = carry > 0;
      this.setZandN(value);
      this.mem.write(adr, value & 0xff);
    }

    this.rola = function(adr, adrh, instr) {
      let carry = (this.r[A] & 0x80) > 0;
      this.r[A] = (this.r[A] << 1) | (this.c ? 1 : 0);
      this.c = carry > 0;
      this.setZandN(this.r[A]);
    }

    this.lsr = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      this.c = (value & 0x1) > 0;
      value >>= 1;
      this.setZandN(value);
      this.mem.write(adr, value & 0xff);
    }

    this.lsra = function(adr, adrh, instr) {
      this.c = (this.r[A] & 0x1) > 0;
      this.r[A] >>= 1;
      this.setZandN(this.r[A]);
    }

    this.ror = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      let carry = (value & 0x1) > 0;
      value = (value >> 1) | (this.c ? 0x80 : 0);
      this.c = carry > 0;
      this.setZandN(value);
      this.mem.write(adr, value & 0xff);
    }

    this.rora = function(adr, adrh, instr) {
      let carry = (this.r[A] & 0x1) > 0;
      this.r[A] = (this.r[A] >> 1) | (this.c ? 0x80 : 0);
      this.c = carry > 0;
      this.setZandN(this.r[A]);
    }

    this.inc = function(adr, adrh, instr) {
      let value = (this.mem.read(adr) + 1) & 0xff;
      this.setZandN(value);
      this.mem.write(adr, value);
    }

    this.inca = function(adr, adrh, instr) {
      this.r[A]++;
      this.setZandN(this.r[A]);
    }

    this.incx = function(adr, adrh, instr) {
      this.r[X]++;
      this.setZandN(this.r[X]);
    }

    this.incy = function(adr, adrh, instr) {
      this.r[Y]++;
      this.setZandN(this.r[Y]);
    }

    this.dec = function(adr, adrh, instr) {
      let value = (this.mem.read(adr) - 1) & 0xff;
      this.setZandN(value);
      this.mem.write(adr, value);
    }

    this.deca = function(adr, adrh, instr) {
      this.r[A]--;
      this.setZandN(this.r[A]);
    }

    this.decx = function(adr, adrh, instr) {
      this.r[X]--;
      this.setZandN(this.r[X]);
    }

    this.decy = function(adr, adrh, instr) {
      this.r[Y]--;
      this.setZandN(this.r[Y]);
    }

    this.pushp = function(adr, adrh, instr) {
      this.push(this.getP());
    }

    this.pusha = function(adr, adrh, instr) {
      this.push(this.r[A]);
    }

    this.pushx = function(adr, adrh, instr) {
      this.push(this.r[X]);
    }

    this.pushy = function(adr, adrh, instr) {
      this.push(this.r[Y]);
    }

    this.movxa = function(adr, adrh, instr) {
      this.r[X] = this.r[A];
      this.setZandN(this.r[X]);
    }

    this.movax = function(adr, adrh, instr) {
      this.r[A] = this.r[X];
      this.setZandN(this.r[A]);
    }

    this.movxp = function(adr, adrh, instr) {
      this.r[X] = this.r[SP];
      this.setZandN(this.r[X]);
    }

    this.movpx = function(adr, adrh, instr) {
      this.r[SP] = this.r[X];
    }

    this.movay = function(adr, adrh, instr) {
      this.r[A] = this.r[Y];
      this.setZandN(this.r[A]);
    }

    this.movya = function(adr, adrh, instr) {
      this.r[Y] = this.r[A];
      this.setZandN(this.r[Y]);
    }

    this.notc = function(adr, adrh, instr) {
      this.c = !this.c;
    }

    this.tset1 = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      let result = this.r[A] + (value ^ 0xff) + 1;
      this.setZandN(result);
      value |= this.r[A];
      this.mem.write(adr, value);
    }

    this.tclr1 = function(adr, adrh, instr) {
      let value = this.mem.read(adr);
      let result = this.r[A] + (value ^ 0xff) + 1;
      this.setZandN(result);
      value &= ~this.r[A];
      this.mem.write(adr, value);
    }

    this.cbne = function(adr, adrh, instr) {
      let value = this.mem.read(adr) ^ 0xff;
      let result = this.r[A] + value + 1;
      this.doBranch((result & 0xff) !== 0, adrh);
    }

    this.dbnz = function(adr, adrh, instr) {
      let value = (this.mem.read(adr) - 1) & 0xff;
      this.mem.write(adr, value);
      this.doBranch(value !== 0, adrh);
    }

    this.dbnzy = function(adr, adrh, instr) {
      this.r[Y]--;
      this.doBranch(this.r[Y] !== 0, adr);
    }

    this.popp = function(adr, adrh, instr) {
      this.setP(this.pop());
    }

    this.popa = function(adr, adrh, instr) {
      this.r[A] = this.pop();
    }

    this.popx = function(adr, adrh, instr) {
      this.r[X] = this.pop();
    }

    this.popy = function(adr, adrh, instr) {
      this.r[Y] = this.pop();
    }

    this.brk = function(adr, adrh, instr) {
      this.push(this.br[PC] >> 8);
      this.push(this.br[PC] & 0xff);
      this.push(this.getP());
      this.i = false;
      this.b = true;
      this.br[PC] = this.mem.read(0xffde) | (this.mem.read(0xffdf) << 8);
    }

    this.jmp = function(adr, adrh, instr) {
      this.br[PC] = adr;
    }

    this.bra = function(adr, adrh, instr) {
      this.br[PC] += adr;
    }

    this.call = function(adr, adrh, instr) {
      this.push(this.br[PC] >> 8);
      this.push(this.br[PC] & 0xff);
      this.br[PC] = adr;
    }

    this.pcall = function(adr, adrh, instr) {
      this.push(this.br[PC] >> 8);
      this.push(this.br[PC] & 0xff);
      this.br[PC] = 0xff00 + (adr & 0xff);
    }

    this.ret = function(adr, adrh, instr) {
      this.br[PC] = this.pop();
      this.br[PC] |= this.pop() << 8;
    }

    this.reti = function(adr, adrh, instr) {
      this.setP(this.pop());
      this.br[PC] = this.pop();
      this.br[PC] |= this.pop() << 8;
    }

    this.xcn = function(adr, adrh, instr) {
      this.r[A] = (this.r[A] >> 4) | (this.r[A] << 4);
      this.setZandN(this.r[A]);
    }

    this.sleep = function(adr, adrh, instr) {
      // interrupts are not supported on the spc in the snes, so act like stop
      this.br[PC]--;
    }

    this.stop = function(adr, adrh, instr) {
      this.br[PC]--;
    }

    this.mul = function(adr, adrh, instr) {
      let result = this.r[Y] * this.r[A];
      this.r[A] = result & 0xff;
      this.r[Y] = (result & 0xff00) >> 8;
      this.setZandN(this.r[Y]);
    }

    this.div = function(adr, adrh, instr) {
      let value = this.r[A] | (this.r[Y] << 8);
      let result = 0xffff;
      let mod = value & 0xff;
      if(this.r[X] !== 0) {
        result = (value / this.r[X]) & 0xffff;
        mod = value % this.r[X];
      }
      this.v = result > 0xff;
      this.h = (this.r[X] & 0xf) <= (this.r[Y] & 0xf);
      this.r[A] = result;
      this.r[Y] = mod;
      this.setZandN(this.r[A]);
    }

    this.daa = function(adr, adrh, instr) {
      if(this.r[A] > 0x99 || this.c) {
        this.r[A] += 0x60;
        this.c = true;
      }
      if((this.r[A] & 0xf) > 9 || this.h) {
        this.r[A] += 6;
      }
      this.setZandN(this.r[A]);
    }

    this.das = function(adr, adrh, instr) {
      if(this.r[A] > 0x99 || !this.c) {
        this.r[A] -= 0x60;
        this.c = false;
      }
      if((this.r[A] & 0xf) > 9 || !this.h) {
        this.r[A] -= 6;
      }
      this.setZandN(this.r[A]);
    }

    // function table

    this.functions = [
      this.nop , this.tcall,this.set1, this.bbs , this.or  , this.or  , this.or  , this.or  , this.or  , this.orm , this.or1 , this.asl , this.asl , this.pushp,this.tset1,this.brk ,
      this.bpl , this.tcall,this.clr1, this.bbc , this.or  , this.or  , this.or  , this.or  , this.orm , this.orm , this.decw, this.asl , this.asla, this.decx, this.cmpx, this.jmp ,
      this.clrp, this.tcall,this.set1, this.bbs , this.and , this.and , this.and , this.and , this.and , this.andm, this.or1n, this.rol , this.rol , this.pusha,this.cbne, this.bra ,
      this.bmi , this.tcall,this.clr1, this.bbc , this.and , this.and , this.and , this.and , this.andm, this.andm, this.incw, this.rol , this.rola, this.incx, this.cmpx, this.call,
      this.setp, this.tcall,this.set1, this.bbs , this.eor , this.eor , this.eor , this.eor , this.eor , this.eorm, this.and1, this.lsr , this.lsr , this.pushx,this.tclr1,this.pcall,
      this.bvc , this.tcall,this.clr1, this.bbc , this.eor , this.eor , this.eor , this.eor , this.eorm, this.eorm, this.cmpw, this.lsr , this.lsra, this.movxa,this.cmpy, this.jmp ,
      this.clrc, this.tcall,this.set1, this.bbs , this.cmp , this.cmp , this.cmp , this.cmp , this.cmp , this.cmpm, this.and1n,this.ror , this.ror , this.pushy,this.dbnz, this.ret ,
      this.bvs , this.tcall,this.clr1, this.bbc , this.cmp , this.cmp , this.cmp , this.cmp , this.cmpm, this.cmpm, this.addw, this.ror , this.rora, this.movax,this.cmpy, this.reti,
      this.setc, this.tcall,this.set1, this.bbs , this.adc , this.adc , this.adc , this.adc , this.adc , this.adcm, this.eor1, this.dec , this.dec , this.movy, this.popp, this.movm,
      this.bcc , this.tcall,this.clr1, this.bbc , this.adc , this.adc , this.adc , this.adc , this.adcm, this.adcm, this.subw, this.dec , this.deca, this.movxp,this.div , this.xcn ,
      this.ei  , this.tcall,this.set1, this.bbs , this.sbc , this.sbc , this.sbc , this.sbc , this.sbc , this.sbcm, this.mov1, this.inc , this.inc , this.cmpy, this.popa, this.movs,
      this.bcs , this.tcall,this.clr1, this.bbc , this.sbc , this.sbc , this.sbc , this.sbc , this.sbcm, this.sbcm, this.movw, this.inc , this.inca, this.movpx,this.das , this.mov ,
      this.di  , this.tcall,this.set1, this.bbs , this.movs, this.movs, this.movs, this.movs, this.cmpx, this.movsx,this.mov1s,this.movsy,this.movsy,this.movx, this.popx, this.mul ,
      this.bne , this.tcall,this.clr1, this.bbc , this.movs, this.movs, this.movs, this.movs, this.movsx,this.movsx,this.movws,this.movsy,this.decy, this.movay,this.cbne, this.daa ,
      this.clrv, this.tcall,this.set1, this.bbs , this.mov , this.mov , this.mov , this.mov , this.mov , this.movx, this.not1, this.movy, this.movy, this.notc, this.popy, this.sleep,
      this.beq , this.tcall,this.clr1, this.bbc , this.mov , this.mov , this.mov , this.mov , this.movx, this.movx, this.movm, this.movy, this.incy, this.movya,this.dbnzy,this.stop
    ];

  }

})();

function Dsp(apu) {

  this.apu = apu;

  this.ram = new Uint8Array(0x80);

  this.samplesL = new Float64Array(534);
  this.samplesR = new Float64Array(534);
  this.sampleOffset = 0;

  this.rates = [
    0, 2048, 1536, 1280, 1024, 768, 640, 512,
    384, 320, 256, 192, 160, 128, 96, 80,
    64, 48, 40, 32, 24, 20, 16, 12,
    10, 8, 6, 5, 4, 3, 2, 1
  ];

  // from NoCach's fullsnes.txt
  this.gaussVals = [
    0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, // \
    0x001, 0x001, 0x001, 0x001, 0x001, 0x001, 0x001, 0x001, 0x001, 0x001, 0x001, 0x002, 0x002, 0x002, 0x002, 0x002, //
    0x002, 0x002, 0x003, 0x003, 0x003, 0x003, 0x003, 0x004, 0x004, 0x004, 0x004, 0x004, 0x005, 0x005, 0x005, 0x005, //
    0x006, 0x006, 0x006, 0x006, 0x007, 0x007, 0x007, 0x008, 0x008, 0x008, 0x009, 0x009, 0x009, 0x00A, 0x00A, 0x00A, //
    0x00B, 0x00B, 0x00B, 0x00C, 0x00C, 0x00D, 0x00D, 0x00E, 0x00E, 0x00F, 0x00F, 0x00F, 0x010, 0x010, 0x011, 0x011, //
    0x012, 0x013, 0x013, 0x014, 0x014, 0x015, 0x015, 0x016, 0x017, 0x017, 0x018, 0x018, 0x019, 0x01A, 0x01B, 0x01B, // entry
    0x01C, 0x01D, 0x01D, 0x01E, 0x01F, 0x020, 0x020, 0x021, 0x022, 0x023, 0x024, 0x024, 0x025, 0x026, 0x027, 0x028, // 000h..0FFh
    0x029, 0x02A, 0x02B, 0x02C, 0x02D, 0x02E, 0x02F, 0x030, 0x031, 0x032, 0x033, 0x034, 0x035, 0x036, 0x037, 0x038, //
    0x03A, 0x03B, 0x03C, 0x03D, 0x03E, 0x040, 0x041, 0x042, 0x043, 0x045, 0x046, 0x047, 0x049, 0x04A, 0x04C, 0x04D, //
    0x04E, 0x050, 0x051, 0x053, 0x054, 0x056, 0x057, 0x059, 0x05A, 0x05C, 0x05E, 0x05F, 0x061, 0x063, 0x064, 0x066, //
    0x068, 0x06A, 0x06B, 0x06D, 0x06F, 0x071, 0x073, 0x075, 0x076, 0x078, 0x07A, 0x07C, 0x07E, 0x080, 0x082, 0x084, //
    0x086, 0x089, 0x08B, 0x08D, 0x08F, 0x091, 0x093, 0x096, 0x098, 0x09A, 0x09C, 0x09F, 0x0A1, 0x0A3, 0x0A6, 0x0A8, //
    0x0AB, 0x0AD, 0x0AF, 0x0B2, 0x0B4, 0x0B7, 0x0BA, 0x0BC, 0x0BF, 0x0C1, 0x0C4, 0x0C7, 0x0C9, 0x0CC, 0x0CF, 0x0D2, //
    0x0D4, 0x0D7, 0x0DA, 0x0DD, 0x0E0, 0x0E3, 0x0E6, 0x0E9, 0x0EC, 0x0EF, 0x0F2, 0x0F5, 0x0F8, 0x0FB, 0x0FE, 0x101, //
    0x104, 0x107, 0x10B, 0x10E, 0x111, 0x114, 0x118, 0x11B, 0x11E, 0x122, 0x125, 0x129, 0x12C, 0x130, 0x133, 0x137, //
    0x13A, 0x13E, 0x141, 0x145, 0x148, 0x14C, 0x150, 0x153, 0x157, 0x15B, 0x15F, 0x162, 0x166, 0x16A, 0x16E, 0x172, // /
    0x176, 0x17A, 0x17D, 0x181, 0x185, 0x189, 0x18D, 0x191, 0x195, 0x19A, 0x19E, 0x1A2, 0x1A6, 0x1AA, 0x1AE, 0x1B2, // \
    0x1B7, 0x1BB, 0x1BF, 0x1C3, 0x1C8, 0x1CC, 0x1D0, 0x1D5, 0x1D9, 0x1DD, 0x1E2, 0x1E6, 0x1EB, 0x1EF, 0x1F3, 0x1F8, //
    0x1FC, 0x201, 0x205, 0x20A, 0x20F, 0x213, 0x218, 0x21C, 0x221, 0x226, 0x22A, 0x22F, 0x233, 0x238, 0x23D, 0x241, //
    0x246, 0x24B, 0x250, 0x254, 0x259, 0x25E, 0x263, 0x267, 0x26C, 0x271, 0x276, 0x27B, 0x280, 0x284, 0x289, 0x28E, //
    0x293, 0x298, 0x29D, 0x2A2, 0x2A6, 0x2AB, 0x2B0, 0x2B5, 0x2BA, 0x2BF, 0x2C4, 0x2C9, 0x2CE, 0x2D3, 0x2D8, 0x2DC, //
    0x2E1, 0x2E6, 0x2EB, 0x2F0, 0x2F5, 0x2FA, 0x2FF, 0x304, 0x309, 0x30E, 0x313, 0x318, 0x31D, 0x322, 0x326, 0x32B, // entry
    0x330, 0x335, 0x33A, 0x33F, 0x344, 0x349, 0x34E, 0x353, 0x357, 0x35C, 0x361, 0x366, 0x36B, 0x370, 0x374, 0x379, // 100h..1FFh
    0x37E, 0x383, 0x388, 0x38C, 0x391, 0x396, 0x39B, 0x39F, 0x3A4, 0x3A9, 0x3AD, 0x3B2, 0x3B7, 0x3BB, 0x3C0, 0x3C5, //
    0x3C9, 0x3CE, 0x3D2, 0x3D7, 0x3DC, 0x3E0, 0x3E5, 0x3E9, 0x3ED, 0x3F2, 0x3F6, 0x3FB, 0x3FF, 0x403, 0x408, 0x40C, //
    0x410, 0x415, 0x419, 0x41D, 0x421, 0x425, 0x42A, 0x42E, 0x432, 0x436, 0x43A, 0x43E, 0x442, 0x446, 0x44A, 0x44E, //
    0x452, 0x455, 0x459, 0x45D, 0x461, 0x465, 0x468, 0x46C, 0x470, 0x473, 0x477, 0x47A, 0x47E, 0x481, 0x485, 0x488, //
    0x48C, 0x48F, 0x492, 0x496, 0x499, 0x49C, 0x49F, 0x4A2, 0x4A6, 0x4A9, 0x4AC, 0x4AF, 0x4B2, 0x4B5, 0x4B7, 0x4BA, //
    0x4BD, 0x4C0, 0x4C3, 0x4C5, 0x4C8, 0x4CB, 0x4CD, 0x4D0, 0x4D2, 0x4D5, 0x4D7, 0x4D9, 0x4DC, 0x4DE, 0x4E0, 0x4E3, //
    0x4E5, 0x4E7, 0x4E9, 0x4EB, 0x4ED, 0x4EF, 0x4F1, 0x4F3, 0x4F5, 0x4F6, 0x4F8, 0x4FA, 0x4FB, 0x4FD, 0x4FF, 0x500, //
    0x502, 0x503, 0x504, 0x506, 0x507, 0x508, 0x50A, 0x50B, 0x50C, 0x50D, 0x50E, 0x50F, 0x510, 0x511, 0x511, 0x512, //
    0x513, 0x514, 0x514, 0x515, 0x516, 0x516, 0x517, 0x517, 0x517, 0x518, 0x518, 0x518, 0x518, 0x518, 0x519, 0x519, // /
  ];

  // decode buffer for BRR decoding
  this.decodeBuffer = new Int16Array(19*8);
  // attack rate, decay rate, sustain rate, release rate, gain rate
  this.rateNums = new Int16Array(5*8);

  this.reset = function() {
    clearArray(this.ram);

    clearArray(this.decodeBuffer);
    clearArray(this.rateNums);
    // set rate for release to 1
    for(let i = 0; i < 8; i++) {
      this.rateNums[i * 5 + 3] = 1;
    }

    this.pitch = [0, 0, 0, 0, 0, 0, 0, 0];
    this.counter = [0, 0, 0, 0, 0, 0, 0, 0];
    this.pitchMod = [false, false, false, false, false, false, false, false];

    this.srcn = [0, 0, 0, 0, 0, 0, 0, 0];
    this.decodeOffset = [0, 0, 0, 0, 0, 0, 0, 0];
    this.prevFlags = [0, 0, 0, 0, 0, 0, 0, 0];
    this.old = [0, 0, 0, 0, 0, 0, 0, 0];
    this.older = [0, 0, 0, 0, 0, 0, 0, 0];

    this.enableNoise = [false, false, false, false, false, false, false, false];
    this.noiseSample = -0x4000;
    this.noiseRate = 0;
    this.noiseCounter = 0;

    this.rateCounter = [0, 0, 0, 0, 0, 0, 0, 0];
    // 0: attack, 1: decay, 2: sustain, 3: release, 4: gain
    this.adsrState = [3, 3, 3, 3, 3, 3, 3, 3];
    this.sustainLevel = [0, 0, 0, 0, 0, 0, 0, 0];
    this.useGain = [false, false, false, false, false, false, false, false];
    this.gainMode = [0, 0, 0, 0, 0, 0, 0, 0];
    this.directGain = [false, false, false, false, false, false, false, false];
    this.gainValue = [0, 0, 0, 0, 0, 0, 0, 0];

    this.gain = [0, 0, 0, 0, 0, 0, 0, 0];

    this.channelVolumeL = [0, 0, 0, 0, 0, 0, 0, 0];
    this.channelVolumeR = [0, 0, 0, 0, 0, 0, 0, 0];
    this.volumeL = 0;
    this.volumeR = 0;
    this.mute = true;

    this.resetFlag = true;
    this.noteOff = [true, true, true, true, true, true, true, true];

    this.sampleOut = [0, 0, 0, 0, 0, 0, 0, 0];

    this.dirPage = 0;
  }
  this.reset();

  // TODO: echo

  this.cycle = function() {

    let totalL = 0;
    let totalR = 0;
    for(let i = 0; i < 8; i++) {
      this.cycleChannel(i);
      totalL += (this.sampleOut[i] * this.channelVolumeL[i]) >> 6;
      totalR += (this.sampleOut[i] * this.channelVolumeR[i]) >> 6;
      totalL = totalL < -0x8000 ? -0x8000 : (totalL > 0x7fff ? 0x7fff : totalL);
      totalR = totalR < -0x8000 ? -0x8000 : (totalR > 0x7fff ? 0x7fff : totalR);
    }
    totalL = (totalL * this.volumeL) >> 7;
    totalR = (totalR * this.volumeR) >> 7;
    totalL = totalL < -0x8000 ? -0x8000 : (totalL > 0x7fff ? 0x7fff : totalL);
    totalR = totalR < -0x8000 ? -0x8000 : (totalR > 0x7fff ? 0x7fff : totalR);
    if(this.mute) {
      totalL = 0;
      totalR = 0;
    }

    this.handleNoise();

    this.samplesL[this.sampleOffset] = totalL / 0x8000;
    this.samplesR[this.sampleOffset] = totalR / 0x8000;
    this.sampleOffset++;
    if(this.sampleOffset > 533) {
      // going past the buffer
      this.sampleOffset = 533;
    }
  }

  this.decodeBrr = function(ch) {
    // copy last 3 old samples to 3 samples from previous brr for interpolation
    this.decodeBuffer[ch * 19] = this.decodeBuffer[ch * 19 + 16];
    this.decodeBuffer[ch * 19 + 1] = this.decodeBuffer[ch * 19 + 17];
    this.decodeBuffer[ch * 19 + 2] = this.decodeBuffer[ch * 19 + 18];

    if(this.prevFlags[ch] === 1 || this.prevFlags[ch] === 3) {
      let sampleAdr = (this.dirPage << 8) + (this.srcn[ch] * 4);
      let loopAdr = this.apu.ram[(sampleAdr + 2) & 0xffff];
      loopAdr |= this.apu.ram[(sampleAdr + 3) & 0xffff] << 8
      this.decodeOffset[ch] = loopAdr;
      if(this.prevFlags[ch] === 1) {
        this.gain[ch] = 0;
        this.adsrState[ch] = 3;
      }
      this.ram[0x7c] |= (1 << ch); // set ENDx
    }
    let header = this.apu.ram[this.decodeOffset[ch]++];
    this.decodeOffset[ch] &= 0xffff;
    let shift = header >> 4;
    let filter = (header & 0xc) >> 2;
    this.prevFlags[ch] = header & 0x3;
    let byte = 0;
    for(let i = 0; i < 16; i++) {
      let s = byte & 0xf;
      if((i & 1) === 0) {
        byte = this.apu.ram[this.decodeOffset[ch]++];
        this.decodeOffset[ch] &= 0xffff;
        s = byte >> 4;
      }
      s = s > 7 ? s - 16 : s;
      if(shift <= 0xc) {
        s = (s << shift) >> 1;
      } else {
        s = s < 0 ? -2048 : 2048;
      }
      let old = this.old[ch];
      let older = this.older[ch];
      switch(filter) {
        case 1: {
          s = s + old * 1 + ((-old * 1) >> 4);
          break;
        }
        case 2: {
          s = s + old * 2 + ((-old * 3) >> 5) - older + ((older * 1) >> 4);
          break;
        }
        case 3: {
          s = s + old * 2 + ((-old * 13) >> 6) - older + ((older * 3) >> 4);
          break;
        }
      }
      s = s > 0x7fff ? 0x7fff : s;
      s = s < -0x8000 ? -0x8000 : s;
      s &= 0x7fff;
      s = s > 0x3fff ? s - 0x8000 : s;
      this.older[ch] = this.old[ch];
      this.old[ch] = s;
      this.decodeBuffer[ch * 19 + i + 3] = s;
    }
  }

  this.interpolate = function(ch, sampleNum, offset) {
    let news = this.decodeBuffer[ch * 19 + sampleNum + 3];
    let old =  this.decodeBuffer[ch * 19 + sampleNum + 2];
    let older =  this.decodeBuffer[ch * 19 + sampleNum + 1];
    let oldest =  this.decodeBuffer[ch * 19 + sampleNum ];
    let out = (this.gaussVals[0xff - offset] * oldest) >> 10;
    out += (this.gaussVals[0x1ff - offset] * older) >> 10;
    out += (this.gaussVals[0x100 + offset] * old) >> 10;
    out &= 0xffff;
    out = out > 0x7fff ? out - 0x10000 : out;
    out += (this.gaussVals[offset] * news) >> 10;
    out = out > 0x7fff ? 0x7fff : (out < -0x8000 ? -0x8000 : out);
    return out >> 1;
  }

  this.handleNoise = function() {
    if(this.noiseRate !== 0) {
      this.noiseCounter++;
    }
    if(this.noiseRate !== 0 && this.noiseCounter >= this.noiseRate) {
      this.noiseCounter = 0;
      let bit0 = this.noiseSample & 1;
      let bit1 = (this.noiseSample >> 1) & 1;
      this.noiseSample = ((this.noiseSample >> 1) & 0x3fff) | ((bit0 ^ bit1) << 14);
      this.noiseSample = this.noiseSample > 0x3fff ? this.noiseSample - 0x8000 : this.noiseSample;
    }
  }

  this.cycleChannel = function(ch) {
    // get the next sample
    let pitch = this.pitch[ch];
    if(this.pitchMod[ch]) {
      let factor = (this.sampleOut[ch - 1] >> 4) + 0x400;
      pitch = (pitch * factor) >> 10;
      pitch = pitch > 0x3fff ? 0x3fff : pitch;
    }
    this.counter[ch] += pitch;
    if(this.counter[ch] > 0xffff) {
      // decode next brr sample
      this.decodeBrr(ch);
    }
    this.counter[ch] &= 0xffff;
    // get the sample out the decode buffer, or get noise
    let sample;
    if(this.enableNoise[ch]) {
      sample = this.noiseSample;
    } else {
      // sample = this.decodeBuffer[ch * 19 + sampleNum + 3];
      sample = this.interpolate(ch, this.counter[ch] >> 12, (this.counter[ch] >> 4) & 0xff);
    }

    // now update the adsr/gain, if we reach the correct amount of cycles
    if(this.noteOff[ch] || this.resetFlag) {
      // if noteoff or reset flag is set, go to release
      this.adsrState[ch] = 3;
      if(this.resetFlag) {
        // also set gain to 0 if reset flag is set
        this.gain[ch] = 0;
      }
    }
    let rate = this.rateNums[ch * 5 + this.adsrState[ch]];
    if(rate !== 0) {
      // only increment if rate is not 0
      this.rateCounter[ch]++;
    }
    // if rate is 0, gain is never updated
    if(rate !== 0 && this.rateCounter[ch] >= rate) {
      this.rateCounter[ch] = 0;
      if(!this.directGain[ch] || !this.useGain[ch] || this.adsrState[ch] === 3) {
        // if not using direct gain, or not using gain at all (using ADSR),
        // or we are in release (which always works), clock it
        switch(this.adsrState[ch]) {
          case 0: {
            // attack
            this.gain[ch] += rate === 1 ? 1024 : 32;
            if(this.gain[ch] >= 0x7e0) {
              this.adsrState[ch] = 1;
            }
            if(this.gain[ch] > 0x7ff) {
              this.gain[ch] = 0x7ff;
            }
            break;
          }
          case 1: {
            // decay
            this.gain[ch] -= ((this.gain[ch] - 1) >> 8) + 1;
            if(this.gain[ch] < this.sustainLevel[ch]) {
              this.adsrState[ch] = 2;
            }
            break;
          }
          case 2: {
            // sustain
            this.gain[ch] -= ((this.gain[ch] - 1) >> 8) + 1;
            break;
          }
          case 3: {
            // release
            this.gain[ch] -= 8;
            if(this.gain[ch] < 0) {
              this.gain[ch] = 0;
            }
            break;
          }
          case 4: {
            // direct gain
            switch(this.gainMode[ch]) {
              case 0: {
                this.gain[ch] -= 32;
                if(this.gain[ch] < 0) {
                  this.gain[ch] = 0;
                }
                break;
              }
              case 1: {
                this.gain[ch] -= ((this.gain[ch] - 1) >> 8) + 1;
                break;
              }
              case 2: {
                this.gain[ch] += 32;
                if(this.gain[ch] > 0x7ff) {
                  this.gain[ch] = 0x7ff;
                }
                break;
              }
              case 3: {
                this.gain[ch] += this.gain[ch] < 0x600 ? 32 : 8;
                if(this.gain[ch] > 0x7ff) {
                  this.gain[ch] = 0x7ff;
                }
                break;
              }
            }
            break;
          }
        }
      }
    }
    if(this.directGain[ch] && this.useGain[ch] && this.adsrState[ch] !== 3) {
      // if using gain, specifcally direct gain and not in release, set the value directly
      this.gain[ch] = this.gainValue[ch];
    }
    let gainedVal = (sample * this.gain[ch]) >> 11;

    // write gain to ENVx and this value to OUTx
    this.ram[(ch << 4) | 8] = this.gain[ch] >> 4;
    this.ram[(ch << 4) | 9] = gainedVal >> 7;
    this.sampleOut[ch] = gainedVal;
  }

  this.read = function(adr) {
    return this.ram[adr & 0x7f];
  }

  this.write = function(adr, value) {
    let channel = (adr & 0x70) >> 4;
    switch(adr) {
      case 0x0: case 0x10: case 0x20: case 0x30: case 0x40: case 0x50: case 0x60: case 0x70: {
        this.channelVolumeL[channel] = (value > 0x7f ? value - 0x100 : value);
        break;
      }
      case 0x1: case 0x11: case 0x21: case 0x31: case 0x41: case 0x51: case 0x61: case 0x71: {
        this.channelVolumeR[channel] = (value > 0x7f ? value - 0x100 : value);
        break;
      }
      case 0x2: case 0x12: case 0x22: case 0x32: case 0x42: case 0x52: case 0x62: case 0x72: {
        this.pitch[channel] &= 0x3f00;
        this.pitch[channel] |= value;
        break;
      }
      case 0x3: case 0x13: case 0x23: case 0x33: case 0x43: case 0x53: case 0x63: case 0x73: {
        this.pitch[channel] &= 0xff;
        this.pitch[channel] |= (value << 8) & 0x3f00;
        break;
      }
      case 0x4: case 0x14: case 0x24: case 0x34: case 0x44: case 0x54: case 0x64: case 0x74: {
        this.srcn[channel] = value;
        break;
      }
      case 0x5: case 0x15: case 0x25: case 0x35: case 0x45: case 0x55: case 0x65: case 0x75: {
        this.rateNums[channel * 5 + 0] = this.rates[(value & 0xf) * 2 + 1];
        this.rateNums[channel * 5 + 1] = this.rates[((value & 0x70) >> 4) * 2 + 16];
        this.useGain[channel] = (value & 0x80) === 0;
        break;
      }
      case 0x6: case 0x16: case 0x26: case 0x36: case 0x46: case 0x56: case 0x66: case 0x76: {
        this.rateNums[channel * 5 + 2] = this.rates[value & 0x1f];
        this.sustainLevel[channel] = (((value & 0xe0) >> 5) + 1) * 0x100;
        break;
      }
      case 0x7: case 0x17: case 0x27: case 0x37: case 0x47: case 0x57: case 0x67: case 0x77: {
        if((value & 0x80) > 0) {
          this.directGain[channel] = false;
          this.gainMode[channel] = (value & 0x60) >> 5;
          this.rateNums[channel * 5 + 4] = this.rates[value & 0x1f];
        } else {
          this.directGain[channel] = true;
          this.gainValue[channel] = (value & 0x7f) * 16;
        }
        break;
      }
      case 0x0c: {
        this.volumeL = (value > 0x7f ? value - 0x100 : value);
        break;
      }
      case 0x1c: {
        this.volumeR = (value > 0x7f ? value - 0x100 : value);
        break;
      }
      case 0x2c: {
        break; // TODO (echo volume L)
      }
      case 0x3c: {
        break; // TODO (echo volume R)
      }
      case 0x4c: {
        let test = 1;
        for(let i = 0; i < 8; i++) {
          if((value & test) > 0) {
            this.prevFlags[i] = 0;
            let sampleAdr = (this.dirPage << 8) + (this.srcn[i] * 4);
            let startAdr = this.apu.ram[sampleAdr & 0xffff];
            startAdr |= this.apu.ram[(sampleAdr + 1) & 0xffff] << 8
            this.decodeOffset[i] = startAdr;
            this.gain[i] = 0;
            if(this.useGain[i]) {
              this.adsrState[i] = 4;
            } else {
              this.adsrState[i] = 0;
            }
            // clear the decode buffer for this channel
            for(let j = 0; j < 19; j++) {
              this.decodeBuffer[i * 19 + j] = 0;
            }
          }
          test <<= 1;
        }
        break;
      }
      case 0x5c: {
        let test = 1;
        for(let i = 0; i < 8; i++) {
          this.noteOff[i] = (value & test) > 0;
          test <<= 1;
        }
        break;
      }
      case 0x6c: {
        this.resetFlag = (value & 0x80) > 0;
        this.mute = (value & 0x40) > 0;
        // TODO: set echo writes
        this.noiseRate = this.rates[value & 0x1f];
        break;
      }
      case 0x7c: {
        // somewhat of a hack, to correctly get the 'writing any value clears all bits' behaviour
        this.ram[0x7c] = 0;
        value = 0;
        break;
      }
      case 0x0d: {
        break; // TODO (echo feedback volume)
      }
      case 0x2d: {
        let test = 2;
        for(let i = 1; i < 8; i++) {
          this.pitchMod[i] = (value & test) > 0;
          test <<= 1;
        }
        break;
      }
      case 0x3d: {
        let test = 1;
        for(let i = 0; i < 8; i++) {
          this.enableNoise[i] = (value & test) > 0;
          test <<= 1;
        }
        break;
      }
      case 0x4d: {
        break; // TODO (echo enable)
      }
      case 0x5d: {
        this.dirPage = value;
        break;
      }
      case 0x6d: {
        break; // TODO (echo address)
      }
      case 0x7d: {
        break; // TODO (echo delay)
      }
      case 0xf: case 0x1f: case 0x2f: case 0x3f: case 0x4f: case 0x5f: case 0x6f: case 0x7f: {
        break; // TODO (echo fir filter)
      }
    }
    this.ram[adr & 0x7f] = value;
  }

}

function Apu(snes) {

  this.snes = snes;

  this.spc = new Spc(this);
  this.dsp = new Dsp(this);

  this.bootRom = new Uint8Array([
    0xcd, 0xef, 0xbd, 0xe8, 0x00, 0xc6, 0x1d, 0xd0, 0xfc, 0x8f, 0xaa, 0xf4, 0x8f, 0xbb, 0xf5, 0x78,
    0xcc, 0xf4, 0xd0, 0xfb, 0x2f, 0x19, 0xeb, 0xf4, 0xd0, 0xfc, 0x7e, 0xf4, 0xd0, 0x0b, 0xe4, 0xf5,
    0xcb, 0xf4, 0xd7, 0x00, 0xfc, 0xd0, 0xf3, 0xab, 0x01, 0x10, 0xef, 0x7e, 0xf4, 0x10, 0xeb, 0xba,
    0xf6, 0xda, 0x00, 0xba, 0xf4, 0xc4, 0xf4, 0xdd, 0x5d, 0xd0, 0xdb, 0x1f, 0x00, 0x00, 0xc0, 0xff
  ]);

  this.ram = new Uint8Array(0x10000);

  this.spcWritePorts = new Uint8Array(4);
  this.spcReadPorts = new Uint8Array(6); // includes 2 bytes of 'ram'

  this.reset = function() {
    clearArray(this.ram);
    clearArray(this.spcWritePorts);
    clearArray(this.spcReadPorts);

    this.dspAdr = 0;
    this.dspRomReadable = true;

    this.spc.reset();
    this.dsp.reset();

    this.cycles = 0;

    // timers
    this.timer1int = 0;
    this.timer1div = 0;
    this.timer1target = 0;
    this.timer1counter = 0;
    this.timer1enabled = false;
    this.timer2int = 0;
    this.timer2div = 0;
    this.timer2target = 0;
    this.timer2counter = 0;
    this.timer2enabled = false;
    this.timer3int = 0;
    this.timer3div = 0;
    this.timer3target = 0;
    this.timer3counter = 0;
    this.timer3enabled = false;
  }
  this.reset();

  this.cycle = function() {
    this.spc.cycle();

    if((this.cycles & 0x1f) === 0) {
      // every 32 cycles
      this.dsp.cycle();
    }

    // run the timers
    if(this.timer1int === 0) {
      this.timer1int = 128;
      if(this.timer1enabled) {
        this.timer1div++;
        this.timer1div &= 0xff;
        if(this.timer1div === this.timer1target) {
          this.timer1div = 0;
          this.timer1counter++;
          this.timer1counter &= 0xf;
        }
      }
    }
    this.timer1int--;

    if(this.timer2int === 0) {
      this.timer2int = 128;
      if(this.timer2enabled) {
        this.timer2div++;
        this.timer2div &= 0xff;
        if(this.timer2div === this.timer2target) {
          this.timer2div = 0;
          this.timer2counter++;
          this.timer2counter &= 0xf;
        }
      }
    }
    this.timer2int--;

    if(this.timer3int === 0) {
      this.timer3int = 16;
      if(this.timer3enabled) {
        this.timer3div++;
        this.timer3div &= 0xff;
        if(this.timer3div === this.timer3target) {
          this.timer3div = 0;
          this.timer3counter++;
          this.timer3counter &= 0xf;
        }
      }
    }
    this.timer3int--;

    this.cycles++;
  }

  this.read = function(adr) {
    adr &= 0xffff;

    switch(adr) {
      case 0xf0:
      case 0xf1:
      case 0xfa:
      case 0xfb:
      case 0xfc: {
        // not readable
        return 0;
      }
      case 0xf2: {
        return this.dspAdr;
      }
      case 0xf3: {
        return this.dsp.read(this.dspAdr & 0x7f);
      }
      case 0xf4:
      case 0xf5:
      case 0xf6:
      case 0xf7:
      case 0xf8:
      case 0xf9: {
        return this.spcReadPorts[adr - 0xf4];
      }
      case 0xfd: {
        let val = this.timer1counter;
        this.timer1counter = 0;
        return val;
      }
      case 0xfe: {
        let val = this.timer2counter;
        this.timer2counter = 0;
        return val;
      }
      case 0xff: {
        let val = this.timer3counter;
        this.timer3counter = 0;
        return val;
      }
    }

    if(adr >= 0xffc0 && this.dspRomReadable) {
      return this.bootRom[adr & 0x3f];
    }

    return this.ram[adr];
  }

  this.write = function(adr, value) {
    adr &= 0xffff;

    switch(adr) {
      case 0xf0: {
        // test register, not emulated
        break;
      }
      case 0xf1: {
        if(!this.timer1enabled && (value & 0x01) > 0) {
          this.timer1div = 0;
          this.timer1counter = 0;
        }
        if(!this.timer2enabled && (value & 0x02) > 0) {
          this.timer2div = 0;
          this.timer2counter = 0;
        }
        if(!this.timer3enabled && (value & 0x04) > 0) {
          this.timer3div = 0;
          this.timer3counter = 0;
        }
        this.timer1enabled = (value & 0x01) > 0;
        this.timer2enabled = (value & 0x02) > 0;
        this.timer3enabled = (value & 0x04) > 0;
        this.dspRomReadable = (value & 0x80) > 0;
        if((value & 0x10) > 0) {
          this.spcReadPorts[0] = 0;
          this.spcReadPorts[1] = 0;
        }
        if((value & 0x20) > 0) {
          this.spcReadPorts[2] = 0;
          this.spcReadPorts[3] = 0;
        }
        break;
      }
      case 0xf2: {
        this.dspAdr = value;
        break;
      }
      case 0xf3: {
        if(this.dspAdr < 0x80) {
          this.dsp.write(this.dspAdr, value);
        }
        break;
      }
      case 0xf4:
      case 0xf5:
      case 0xf6:
      case 0xf7: {
        this.spcWritePorts[adr - 0xf4] = value;
        break;
      }
      case 0xf8:
      case 0xf9: {
        this.spcReadPorts[adr - 0xf4] = value;
      }
      case 0xfa: {
        this.timer1target = value;
        break;
      }
      case 0xfb: {
        this.timer2target = value;
        break;
      }
      case 0xfc: {
        this.timer3target = value;
        break;
      }
    }

    this.ram[adr] = value;
  }

  this.setSamples = function(left, right, sampleCount) {
    let add = 534 / sampleCount;
    let total = 0;
    for(let i = 0; i < sampleCount; i++) {
      left[i] =  this.dsp.samplesL[total & 0xffff];
      right[i] =  this.dsp.samplesR[total & 0xffff];
      total += add;
    }
    this.dsp.sampleOffset = 0;
  }
}
export { Apu }
