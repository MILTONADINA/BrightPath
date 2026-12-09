//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_physical_issue_request_dto.g.dart';

/// CohortExportPhysicalIssueRequestDto
///
/// Properties:
/// * [intentId]
/// * [recipientId] - Confirmed export recipient
/// * [handedOverAt] - Hand-over time (ISO 8601)
/// * [custodyReceiptRef] - Custody receipt reference
@BuiltValue()
abstract class CohortExportPhysicalIssueRequestDto
    implements
        Built<
          CohortExportPhysicalIssueRequestDto,
          CohortExportPhysicalIssueRequestDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Confirmed export recipient
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  /// Hand-over time (ISO 8601)
  @BuiltValueField(wireName: r'handed_over_at')
  String get handedOverAt;

  /// Custody receipt reference
  @BuiltValueField(wireName: r'custody_receipt_ref')
  String get custodyReceiptRef;

  CohortExportPhysicalIssueRequestDto._();

  factory CohortExportPhysicalIssueRequestDto([
    void updates(CohortExportPhysicalIssueRequestDtoBuilder b),
  ]) = _$CohortExportPhysicalIssueRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportPhysicalIssueRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportPhysicalIssueRequestDto> get serializer =>
      _$CohortExportPhysicalIssueRequestDtoSerializer();
}

class _$CohortExportPhysicalIssueRequestDtoSerializer
    implements PrimitiveSerializer<CohortExportPhysicalIssueRequestDto> {
  @override
  final Iterable<Type> types = const [
    CohortExportPhysicalIssueRequestDto,
    _$CohortExportPhysicalIssueRequestDto,
  ];

  @override
  final String wireName = r'CohortExportPhysicalIssueRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportPhysicalIssueRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'handed_over_at';
    yield serializers.serialize(
      object.handedOverAt,
      specifiedType: const FullType(String),
    );
    yield r'custody_receipt_ref';
    yield serializers.serialize(
      object.custodyReceiptRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortExportPhysicalIssueRequestDto object, {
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
    required CohortExportPhysicalIssueRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'handed_over_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handedOverAt = valueDes;
          break;
        case r'custody_receipt_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyReceiptRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortExportPhysicalIssueRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportPhysicalIssueRequestDtoBuilder();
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
