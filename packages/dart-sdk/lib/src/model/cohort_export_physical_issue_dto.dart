//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_physical_issue_dto.g.dart';

/// CohortExportPhysicalIssueDto
///
/// Properties:
/// * [exportId]
/// * [recipientId]
/// * [handedOverBy]
/// * [handedOverAt]
/// * [custodyReceiptRef]
@BuiltValue()
abstract class CohortExportPhysicalIssueDto
    implements
        Built<
          CohortExportPhysicalIssueDto,
          CohortExportPhysicalIssueDtoBuilder
        > {
  @BuiltValueField(wireName: r'export_id')
  String get exportId;

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'handed_over_by')
  String get handedOverBy;

  @BuiltValueField(wireName: r'handed_over_at')
  String get handedOverAt;

  @BuiltValueField(wireName: r'custody_receipt_ref')
  String get custodyReceiptRef;

  CohortExportPhysicalIssueDto._();

  factory CohortExportPhysicalIssueDto([
    void updates(CohortExportPhysicalIssueDtoBuilder b),
  ]) = _$CohortExportPhysicalIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportPhysicalIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportPhysicalIssueDto> get serializer =>
      _$CohortExportPhysicalIssueDtoSerializer();
}

class _$CohortExportPhysicalIssueDtoSerializer
    implements PrimitiveSerializer<CohortExportPhysicalIssueDto> {
  @override
  final Iterable<Type> types = const [
    CohortExportPhysicalIssueDto,
    _$CohortExportPhysicalIssueDto,
  ];

  @override
  final String wireName = r'CohortExportPhysicalIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportPhysicalIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'export_id';
    yield serializers.serialize(
      object.exportId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'handed_over_by';
    yield serializers.serialize(
      object.handedOverBy,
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
    CohortExportPhysicalIssueDto object, {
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
    required CohortExportPhysicalIssueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'export_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exportId = valueDes;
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
        case r'handed_over_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handedOverBy = valueDes;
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
  CohortExportPhysicalIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportPhysicalIssueDtoBuilder();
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
