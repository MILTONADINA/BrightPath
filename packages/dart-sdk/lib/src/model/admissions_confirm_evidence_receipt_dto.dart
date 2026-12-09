//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_confirm_evidence_receipt_dto.g.dart';

/// AdmissionsConfirmEvidenceReceiptDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
@BuiltValue()
abstract class AdmissionsConfirmEvidenceReceiptDto
    implements
        Built<
          AdmissionsConfirmEvidenceReceiptDto,
          AdmissionsConfirmEvidenceReceiptDtoBuilder
        > {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  AdmissionsConfirmEvidenceReceiptDto._();

  factory AdmissionsConfirmEvidenceReceiptDto([
    void updates(AdmissionsConfirmEvidenceReceiptDtoBuilder b),
  ]) = _$AdmissionsConfirmEvidenceReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsConfirmEvidenceReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsConfirmEvidenceReceiptDto> get serializer =>
      _$AdmissionsConfirmEvidenceReceiptDtoSerializer();
}

class _$AdmissionsConfirmEvidenceReceiptDtoSerializer
    implements PrimitiveSerializer<AdmissionsConfirmEvidenceReceiptDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsConfirmEvidenceReceiptDto,
    _$AdmissionsConfirmEvidenceReceiptDto,
  ];

  @override
  final String wireName = r'AdmissionsConfirmEvidenceReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsConfirmEvidenceReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsConfirmEvidenceReceiptDto object, {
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
    required AdmissionsConfirmEvidenceReceiptDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsConfirmEvidenceReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsConfirmEvidenceReceiptDtoBuilder();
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
