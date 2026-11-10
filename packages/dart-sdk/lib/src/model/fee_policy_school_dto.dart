//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'fee_policy_school_dto.g.dart';

/// FeePolicySchoolDto
///
/// Properties:
/// * [organizationId]
/// * [name]
@BuiltValue()
abstract class FeePolicySchoolDto
    implements Built<FeePolicySchoolDto, FeePolicySchoolDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'name')
  String get name;

  FeePolicySchoolDto._();

  factory FeePolicySchoolDto([void updates(FeePolicySchoolDtoBuilder b)]) =
      _$FeePolicySchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeePolicySchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeePolicySchoolDto> get serializer =>
      _$FeePolicySchoolDtoSerializer();
}

class _$FeePolicySchoolDtoSerializer
    implements PrimitiveSerializer<FeePolicySchoolDto> {
  @override
  final Iterable<Type> types = const [FeePolicySchoolDto, _$FeePolicySchoolDto];

  @override
  final String wireName = r'FeePolicySchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeePolicySchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeePolicySchoolDto object, {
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
    required FeePolicySchoolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FeePolicySchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeePolicySchoolDtoBuilder();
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
