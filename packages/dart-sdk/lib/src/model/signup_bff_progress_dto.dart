//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'signup_bff_progress_dto.g.dart';

/// SignupBffProgressDto
///
/// Properties:
/// * [stage]
@BuiltValue()
abstract class SignupBffProgressDto
    implements Built<SignupBffProgressDto, SignupBffProgressDtoBuilder> {
  @BuiltValueField(wireName: r'stage')
  SignupBffProgressDtoStageEnum get stage;
  // enum stageEnum {  register,  confirm_email,  school_details,  };

  SignupBffProgressDto._();

  factory SignupBffProgressDto([void updates(SignupBffProgressDtoBuilder b)]) =
      _$SignupBffProgressDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SignupBffProgressDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SignupBffProgressDto> get serializer =>
      _$SignupBffProgressDtoSerializer();
}

class _$SignupBffProgressDtoSerializer
    implements PrimitiveSerializer<SignupBffProgressDto> {
  @override
  final Iterable<Type> types = const [
    SignupBffProgressDto,
    _$SignupBffProgressDto
  ];

  @override
  final String wireName = r'SignupBffProgressDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SignupBffProgressDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'stage';
    yield serializers.serialize(
      object.stage,
      specifiedType: const FullType(SignupBffProgressDtoStageEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SignupBffProgressDto object, {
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
    required SignupBffProgressDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'stage':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SignupBffProgressDtoStageEnum),
          ) as SignupBffProgressDtoStageEnum;
          result.stage = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SignupBffProgressDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SignupBffProgressDtoBuilder();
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

class SignupBffProgressDtoStageEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'register')
  static const SignupBffProgressDtoStageEnum register =
      _$signupBffProgressDtoStageEnum_register;
  @BuiltValueEnumConst(wireName: r'confirm_email')
  static const SignupBffProgressDtoStageEnum confirmEmail =
      _$signupBffProgressDtoStageEnum_confirmEmail;
  @BuiltValueEnumConst(wireName: r'school_details')
  static const SignupBffProgressDtoStageEnum schoolDetails =
      _$signupBffProgressDtoStageEnum_schoolDetails;

  static Serializer<SignupBffProgressDtoStageEnum> get serializer =>
      _$signupBffProgressDtoStageEnumSerializer;

  const SignupBffProgressDtoStageEnum._(String name) : super(name);

  static BuiltSet<SignupBffProgressDtoStageEnum> get values =>
      _$signupBffProgressDtoStageEnumValues;
  static SignupBffProgressDtoStageEnum valueOf(String name) =>
      _$signupBffProgressDtoStageEnumValueOf(name);
}
