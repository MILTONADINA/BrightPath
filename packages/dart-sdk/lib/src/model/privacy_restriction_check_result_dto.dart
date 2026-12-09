//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_restriction_check_result_dto.g.dart';

/// PrivacyRestrictionCheckResultDto
///
/// Properties:
/// * [proceed]
@BuiltValue()
abstract class PrivacyRestrictionCheckResultDto
    implements
        Built<
          PrivacyRestrictionCheckResultDto,
          PrivacyRestrictionCheckResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'proceed')
  bool get proceed;

  PrivacyRestrictionCheckResultDto._();

  factory PrivacyRestrictionCheckResultDto([
    void updates(PrivacyRestrictionCheckResultDtoBuilder b),
  ]) = _$PrivacyRestrictionCheckResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRestrictionCheckResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRestrictionCheckResultDto> get serializer =>
      _$PrivacyRestrictionCheckResultDtoSerializer();
}

class _$PrivacyRestrictionCheckResultDtoSerializer
    implements PrimitiveSerializer<PrivacyRestrictionCheckResultDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRestrictionCheckResultDto,
    _$PrivacyRestrictionCheckResultDto,
  ];

  @override
  final String wireName = r'PrivacyRestrictionCheckResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRestrictionCheckResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'proceed';
    yield serializers.serialize(
      object.proceed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRestrictionCheckResultDto object, {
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
    required PrivacyRestrictionCheckResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'proceed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.proceed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRestrictionCheckResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRestrictionCheckResultDtoBuilder();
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
