//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_approve_jurisdiction_dto.g.dart';

/// LocalePolicyApproveJurisdictionDto
///
/// Properties:
/// * [intentId]
/// * [decisionRef] - Reference of the decision that admits this record
/// * [tenantId]
@BuiltValue()
abstract class LocalePolicyApproveJurisdictionDto
    implements
        Built<LocalePolicyApproveJurisdictionDto,
            LocalePolicyApproveJurisdictionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Reference of the decision that admits this record
  @BuiltValueField(wireName: r'decision_ref')
  String get decisionRef;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  LocalePolicyApproveJurisdictionDto._();

  factory LocalePolicyApproveJurisdictionDto(
          [void updates(LocalePolicyApproveJurisdictionDtoBuilder b)]) =
      _$LocalePolicyApproveJurisdictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyApproveJurisdictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyApproveJurisdictionDto> get serializer =>
      _$LocalePolicyApproveJurisdictionDtoSerializer();
}

class _$LocalePolicyApproveJurisdictionDtoSerializer
    implements PrimitiveSerializer<LocalePolicyApproveJurisdictionDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyApproveJurisdictionDto,
    _$LocalePolicyApproveJurisdictionDto
  ];

  @override
  final String wireName = r'LocalePolicyApproveJurisdictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyApproveJurisdictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision_ref';
    yield serializers.serialize(
      object.decisionRef,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyApproveJurisdictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LocalePolicyApproveJurisdictionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'decision_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.decisionRef = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyApproveJurisdictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyApproveJurisdictionDtoBuilder();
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
