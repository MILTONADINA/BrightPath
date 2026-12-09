//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conduct_hearing_receipt_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_hearing_fair_process_dto.g.dart';

/// ConductHearingFairProcessDto
///
/// Properties:
/// * [hearingId]
/// * [hearingDate] - School-local hearing day (YYYY-MM-DD)
/// * [isFinal]
/// * [receipts]
/// * [receiptsTruncated] - True when more than 100 receipts exist (oldest 100 shown)
/// * [advocatePresent] - An advocate is recorded present on this hearing
/// * [approvedExceptionId] - Approved fair-process exception id, or null
/// * [allegationsTotal]
/// * [allegationsDecided]
/// * [finalizeAllowed] - Whether the finalize gates would currently admit the hearing
/// * [finalizeRefusalCode] - Gate code of the first refusal, or null when allowed
/// * [finalizeRefusalReason] - Plain-language refusal reason, or null when allowed
@BuiltValue()
abstract class ConductHearingFairProcessDto
    implements
        Built<
          ConductHearingFairProcessDto,
          ConductHearingFairProcessDtoBuilder
        > {
  @BuiltValueField(wireName: r'hearing_id')
  String get hearingId;

  /// School-local hearing day (YYYY-MM-DD)
  @BuiltValueField(wireName: r'hearing_date')
  String get hearingDate;

  @BuiltValueField(wireName: r'is_final')
  bool get isFinal;

  @BuiltValueField(wireName: r'receipts')
  BuiltList<ConductHearingReceiptViewDto> get receipts;

  /// True when more than 100 receipts exist (oldest 100 shown)
  @BuiltValueField(wireName: r'receipts_truncated')
  bool get receiptsTruncated;

  /// An advocate is recorded present on this hearing
  @BuiltValueField(wireName: r'advocate_present')
  bool get advocatePresent;

  /// Approved fair-process exception id, or null
  @BuiltValueField(wireName: r'approved_exception_id')
  String? get approvedExceptionId;

  @BuiltValueField(wireName: r'allegations_total')
  num get allegationsTotal;

  @BuiltValueField(wireName: r'allegations_decided')
  num get allegationsDecided;

  /// Whether the finalize gates would currently admit the hearing
  @BuiltValueField(wireName: r'finalize_allowed')
  bool get finalizeAllowed;

  /// Gate code of the first refusal, or null when allowed
  @BuiltValueField(wireName: r'finalize_refusal_code')
  String? get finalizeRefusalCode;

  /// Plain-language refusal reason, or null when allowed
  @BuiltValueField(wireName: r'finalize_refusal_reason')
  String? get finalizeRefusalReason;

  ConductHearingFairProcessDto._();

  factory ConductHearingFairProcessDto([
    void updates(ConductHearingFairProcessDtoBuilder b),
  ]) = _$ConductHearingFairProcessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductHearingFairProcessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductHearingFairProcessDto> get serializer =>
      _$ConductHearingFairProcessDtoSerializer();
}

class _$ConductHearingFairProcessDtoSerializer
    implements PrimitiveSerializer<ConductHearingFairProcessDto> {
  @override
  final Iterable<Type> types = const [
    ConductHearingFairProcessDto,
    _$ConductHearingFairProcessDto,
  ];

  @override
  final String wireName = r'ConductHearingFairProcessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductHearingFairProcessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'hearing_id';
    yield serializers.serialize(
      object.hearingId,
      specifiedType: const FullType(String),
    );
    yield r'hearing_date';
    yield serializers.serialize(
      object.hearingDate,
      specifiedType: const FullType(String),
    );
    yield r'is_final';
    yield serializers.serialize(
      object.isFinal,
      specifiedType: const FullType(bool),
    );
    yield r'receipts';
    yield serializers.serialize(
      object.receipts,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductHearingReceiptViewDto),
      ]),
    );
    yield r'receipts_truncated';
    yield serializers.serialize(
      object.receiptsTruncated,
      specifiedType: const FullType(bool),
    );
    yield r'advocate_present';
    yield serializers.serialize(
      object.advocatePresent,
      specifiedType: const FullType(bool),
    );
    yield r'approved_exception_id';
    yield object.approvedExceptionId == null
        ? null
        : serializers.serialize(
            object.approvedExceptionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'allegations_total';
    yield serializers.serialize(
      object.allegationsTotal,
      specifiedType: const FullType(num),
    );
    yield r'allegations_decided';
    yield serializers.serialize(
      object.allegationsDecided,
      specifiedType: const FullType(num),
    );
    yield r'finalize_allowed';
    yield serializers.serialize(
      object.finalizeAllowed,
      specifiedType: const FullType(bool),
    );
    yield r'finalize_refusal_code';
    yield object.finalizeRefusalCode == null
        ? null
        : serializers.serialize(
            object.finalizeRefusalCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'finalize_refusal_reason';
    yield object.finalizeRefusalReason == null
        ? null
        : serializers.serialize(
            object.finalizeRefusalReason,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductHearingFairProcessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ConductHearingFairProcessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'hearing_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hearingId = valueDes;
          break;
        case r'hearing_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hearingDate = valueDes;
          break;
        case r'is_final':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isFinal = valueDes;
          break;
        case r'receipts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductHearingReceiptViewDto),
                    ]),
                  )
                  as BuiltList<ConductHearingReceiptViewDto>;
          result.receipts.replace(valueDes);
          break;
        case r'receipts_truncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.receiptsTruncated = valueDes;
          break;
        case r'advocate_present':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.advocatePresent = valueDes;
          break;
        case r'approved_exception_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedExceptionId = valueDes;
          break;
        case r'allegations_total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.allegationsTotal = valueDes;
          break;
        case r'allegations_decided':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.allegationsDecided = valueDes;
          break;
        case r'finalize_allowed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.finalizeAllowed = valueDes;
          break;
        case r'finalize_refusal_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.finalizeRefusalCode = valueDes;
          break;
        case r'finalize_refusal_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.finalizeRefusalReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductHearingFairProcessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductHearingFairProcessDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
