//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/gpa_rule_treatments_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'gpa_rule_version_row_response_dto.g.dart';

/// GpaRuleVersionRowResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [versionNo]
/// * [intentId]
/// * [treatments]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class GpaRuleVersionRowResponseDto
    implements
        Built<
          GpaRuleVersionRowResponseDto,
          GpaRuleVersionRowResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'treatments')
  GpaRuleTreatmentsResponseDto get treatments;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  GpaRuleVersionRowResponseDto._();

  factory GpaRuleVersionRowResponseDto([
    void updates(GpaRuleVersionRowResponseDtoBuilder b),
  ]) = _$GpaRuleVersionRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GpaRuleVersionRowResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GpaRuleVersionRowResponseDto> get serializer =>
      _$GpaRuleVersionRowResponseDtoSerializer();
}

class _$GpaRuleVersionRowResponseDtoSerializer
    implements PrimitiveSerializer<GpaRuleVersionRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    GpaRuleVersionRowResponseDto,
    _$GpaRuleVersionRowResponseDto,
  ];

  @override
  final String wireName = r'GpaRuleVersionRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GpaRuleVersionRowResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'treatments';
    yield serializers.serialize(
      object.treatments,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDto),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GpaRuleVersionRowResponseDto object, {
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
    required GpaRuleVersionRowResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'treatments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(GpaRuleTreatmentsResponseDto),
                  )
                  as GpaRuleTreatmentsResponseDto;
          result.treatments.replace(valueDes);
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GpaRuleVersionRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GpaRuleVersionRowResponseDtoBuilder();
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
