//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_session_custody_storage_transfer_error_code.g.dart';

class NativeSessionCustodyStorageTransferErrorCode extends EnumClass {
  @BuiltValueEnumConst(wireName: r'STORAGE.TRANSFER.LEGACY_UPLOAD_DISABLED')
  static const NativeSessionCustodyStorageTransferErrorCode
      sTORAGEPeriodTRANSFERPeriodLEGACYUPLOADDISABLED =
      _$sTORAGEPeriodTRANSFERPeriodLEGACYUPLOADDISABLED;
  @BuiltValueEnumConst(wireName: r'STORAGE.TRANSFER.CLIENT_PATH_REFUSED')
  static const NativeSessionCustodyStorageTransferErrorCode
      sTORAGEPeriodTRANSFERPeriodCLIENTPATHREFUSED =
      _$sTORAGEPeriodTRANSFERPeriodCLIENTPATHREFUSED;
  @BuiltValueEnumConst(wireName: r'STORAGE.TRANSFER.RESERVATION_NOT_FOUND')
  static const NativeSessionCustodyStorageTransferErrorCode
      sTORAGEPeriodTRANSFERPeriodRESERVATIONNOTFOUND =
      _$sTORAGEPeriodTRANSFERPeriodRESERVATIONNOTFOUND;
  @BuiltValueEnumConst(wireName: r'STORAGE.TRANSFER.AUTHORITY_URL_REFUSED')
  static const NativeSessionCustodyStorageTransferErrorCode
      sTORAGEPeriodTRANSFERPeriodAUTHORITYURLREFUSED =
      _$sTORAGEPeriodTRANSFERPeriodAUTHORITYURLREFUSED;
  @BuiltValueEnumConst(wireName: r'STORAGE.PROXY.BOUNDARY_DENIED')
  static const NativeSessionCustodyStorageTransferErrorCode
      sTORAGEPeriodPROXYPeriodBOUNDARYDENIED =
      _$sTORAGEPeriodPROXYPeriodBOUNDARYDENIED;

  static Serializer<NativeSessionCustodyStorageTransferErrorCode>
      get serializer =>
          _$nativeSessionCustodyStorageTransferErrorCodeSerializer;

  const NativeSessionCustodyStorageTransferErrorCode._(String name)
      : super(name);

  static BuiltSet<NativeSessionCustodyStorageTransferErrorCode> get values =>
      _$values;
  static NativeSessionCustodyStorageTransferErrorCode valueOf(String name) =>
      _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class NativeSessionCustodyStorageTransferErrorCodeMixin = Object
    with _$NativeSessionCustodyStorageTransferErrorCodeMixin;
