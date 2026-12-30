//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'signup_bff_school_opened_dto.g.dart';

/// SignupBffSchoolOpenedDto
///
/// Properties:
/// * [stage]
/// * [trialEndsAt]
@BuiltValue()
abstract class SignupBffSchoolOpenedDto
    implements
        Built<SignupBffSchoolOpenedDto, SignupBffSchoolOpenedDtoBuilder> {
  @BuiltValueField(wireName: r'stage')
  SignupBffSchoolOpenedDtoStageEnum get stage;
  // enum stageEnum {  open,  };

  @BuiltValueField(wireName: r'trialEndsAt')
  DateTime get trialEndsAt;

  SignupBffSchoolOpenedDto._();

  factory SignupBffSchoolOpenedDto(
          [void updates(SignupBffSchoolOpenedDtoBuilder b)]) =
      _$SignupBffSchoolOpenedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SignupBffSchoolOpenedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SignupBffSchoolOpenedDto> get serializer =>
      _$SignupBffSchoolOpenedDtoSerializer();
}

class _$SignupBffSchoolOpenedDtoSerializer
    implements PrimitiveSerializer<SignupBffSchoolOpenedDto> {
  @override
  final Iterable<Type> types = const [
    SignupBffSchoolOpenedDto,
    _$SignupBffSchoolOpenedDto
  ];

  @override
  final String wireName = r'SignupBffSchoolOpenedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SignupBffSchoolOpenedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'stage';
    yield serializers.serialize(
      object.stage,
      specifiedType: const FullType(SignupBffSchoolOpenedDtoStageEnum),
    );
    yield r'trialEndsAt';
    yield serializers.serialize(
      object.trialEndsAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SignupBffSchoolOpenedDto object, {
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
    required SignupBffSchoolOpenedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'stage':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SignupBffSchoolOpenedDtoStageEnum),
          ) as SignupBffSchoolOpenedDtoStageEnum;
          result.stage = valueDes;
          break;
        case r'trialEndsAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.trialEndsAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SignupBffSchoolOpenedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SignupBffSchoolOpenedDtoBuilder();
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

class SignupBffSchoolOpenedDtoStageEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const SignupBffSchoolOpenedDtoStageEnum open =
      _$signupBffSchoolOpenedDtoStageEnum_open;

  static Serializer<SignupBffSchoolOpenedDtoStageEnum> get serializer =>
      _$signupBffSchoolOpenedDtoStageEnumSerializer;

  const SignupBffSchoolOpenedDtoStageEnum._(String name) : super(name);

  static BuiltSet<SignupBffSchoolOpenedDtoStageEnum> get values =>
      _$signupBffSchoolOpenedDtoStageEnumValues;
  static SignupBffSchoolOpenedDtoStageEnum valueOf(String name) =>
      _$signupBffSchoolOpenedDtoStageEnumValueOf(name);
}
