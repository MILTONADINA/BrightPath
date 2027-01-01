//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_version_dto.g.dart';

/// RestrictedFundVersionDto
///
/// Properties:
/// * [organizationId]
/// * [expectedVersion]
@BuiltValue()
abstract class RestrictedFundVersionDto
    implements
        Built<RestrictedFundVersionDto, RestrictedFundVersionDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  RestrictedFundVersionDto._();

  factory RestrictedFundVersionDto(
          [void updates(RestrictedFundVersionDtoBuilder b)]) =
      _$RestrictedFundVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundVersionDto> get serializer =>
      _$RestrictedFundVersionDtoSerializer();
}

class _$RestrictedFundVersionDtoSerializer
    implements PrimitiveSerializer<RestrictedFundVersionDto> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundVersionDto,
    _$RestrictedFundVersionDto
  ];

  @override
  final String wireName = r'RestrictedFundVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RestrictedFundVersionDto object, {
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
    required RestrictedFundVersionDtoBuilder result,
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
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RestrictedFundVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundVersionDtoBuilder();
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
