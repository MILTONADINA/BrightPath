//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_lift_restriction_dto.g.dart';

/// PrivacyLiftRestrictionDto
///
/// Properties:
/// * [expectedVersion]
/// * [reason]
@BuiltValue()
abstract class PrivacyLiftRestrictionDto
    implements
        Built<PrivacyLiftRestrictionDto, PrivacyLiftRestrictionDtoBuilder> {
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  PrivacyLiftRestrictionDto._();

  factory PrivacyLiftRestrictionDto([
    void updates(PrivacyLiftRestrictionDtoBuilder b),
  ]) = _$PrivacyLiftRestrictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyLiftRestrictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyLiftRestrictionDto> get serializer =>
      _$PrivacyLiftRestrictionDtoSerializer();
}

class _$PrivacyLiftRestrictionDtoSerializer
    implements PrimitiveSerializer<PrivacyLiftRestrictionDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyLiftRestrictionDto,
    _$PrivacyLiftRestrictionDto,
  ];

  @override
  final String wireName = r'PrivacyLiftRestrictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyLiftRestrictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyLiftRestrictionDto object, {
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
    required PrivacyLiftRestrictionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyLiftRestrictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyLiftRestrictionDtoBuilder();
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
