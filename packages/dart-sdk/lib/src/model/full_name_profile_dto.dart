//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'full_name_profile_dto.g.dart';

/// FullNameProfileDto
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class FullNameProfileDto
    implements Built<FullNameProfileDto, FullNameProfileDtoBuilder> {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  FullNameProfileDto._();

  factory FullNameProfileDto([void updates(FullNameProfileDtoBuilder b)]) =
      _$FullNameProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FullNameProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FullNameProfileDto> get serializer =>
      _$FullNameProfileDtoSerializer();
}

class _$FullNameProfileDtoSerializer
    implements PrimitiveSerializer<FullNameProfileDto> {
  @override
  final Iterable<Type> types = const [FullNameProfileDto, _$FullNameProfileDto];

  @override
  final String wireName = r'FullNameProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FullNameProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FullNameProfileDto object, {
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
    required FullNameProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FullNameProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FullNameProfileDtoBuilder();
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
