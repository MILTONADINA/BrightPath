//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_update_dto.g.dart';

/// RestrictedFundUpdateDto
///
/// Properties:
/// * [organizationId]
/// * [expectedVersion]
/// * [purposeRef]
/// * [currency] - ISO 4217 code
@BuiltValue()
abstract class RestrictedFundUpdateDto
    implements Built<RestrictedFundUpdateDto, RestrictedFundUpdateDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'purpose_ref')
  String get purposeRef;

  /// ISO 4217 code
  @BuiltValueField(wireName: r'currency')
  String get currency;

  RestrictedFundUpdateDto._();

  factory RestrictedFundUpdateDto(
          [void updates(RestrictedFundUpdateDtoBuilder b)]) =
      _$RestrictedFundUpdateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundUpdateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundUpdateDto> get serializer =>
      _$RestrictedFundUpdateDtoSerializer();
}

class _$RestrictedFundUpdateDtoSerializer
    implements PrimitiveSerializer<RestrictedFundUpdateDto> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundUpdateDto,
    _$RestrictedFundUpdateDto
  ];

  @override
  final String wireName = r'RestrictedFundUpdateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundUpdateDto object, {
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
    yield r'purpose_ref';
    yield serializers.serialize(
      object.purposeRef,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RestrictedFundUpdateDto object, {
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
    required RestrictedFundUpdateDtoBuilder result,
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
        case r'purpose_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.purposeRef = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RestrictedFundUpdateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundUpdateDtoBuilder();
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
