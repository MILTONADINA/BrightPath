//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'signup_bff_confirm_dto.g.dart';

/// SignupBffConfirmDto
///
/// Properties:
/// * [code]
@BuiltValue()
abstract class SignupBffConfirmDto
    implements Built<SignupBffConfirmDto, SignupBffConfirmDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  SignupBffConfirmDto._();

  factory SignupBffConfirmDto([void updates(SignupBffConfirmDtoBuilder b)]) =
      _$SignupBffConfirmDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SignupBffConfirmDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SignupBffConfirmDto> get serializer =>
      _$SignupBffConfirmDtoSerializer();
}

class _$SignupBffConfirmDtoSerializer
    implements PrimitiveSerializer<SignupBffConfirmDto> {
  @override
  final Iterable<Type> types = const [
    SignupBffConfirmDto,
    _$SignupBffConfirmDto
  ];

  @override
  final String wireName = r'SignupBffConfirmDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SignupBffConfirmDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SignupBffConfirmDto object, {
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
    required SignupBffConfirmDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SignupBffConfirmDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SignupBffConfirmDtoBuilder();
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
