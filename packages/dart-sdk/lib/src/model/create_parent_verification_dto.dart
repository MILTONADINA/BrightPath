//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_parent_verification_dto.g.dart';

/// CreateParentVerificationDto
///
/// Properties:
/// * [parentId]
/// * [studentId]
/// * [verificationMethod]
@BuiltValue()
abstract class CreateParentVerificationDto
    implements
        Built<CreateParentVerificationDto, CreateParentVerificationDtoBuilder> {
  @BuiltValueField(wireName: r'parent_id')
  String get parentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'verification_method')
  CreateParentVerificationDtoVerificationMethodEnum get verificationMethod;
  // enum verificationMethodEnum {  phone,  email,  };

  CreateParentVerificationDto._();

  factory CreateParentVerificationDto([
    void updates(CreateParentVerificationDtoBuilder b),
  ]) = _$CreateParentVerificationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateParentVerificationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateParentVerificationDto> get serializer =>
      _$CreateParentVerificationDtoSerializer();
}

class _$CreateParentVerificationDtoSerializer
    implements PrimitiveSerializer<CreateParentVerificationDto> {
  @override
  final Iterable<Type> types = const [
    CreateParentVerificationDto,
    _$CreateParentVerificationDto,
  ];

  @override
  final String wireName = r'CreateParentVerificationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateParentVerificationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'parent_id';
    yield serializers.serialize(
      object.parentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'verification_method';
    yield serializers.serialize(
      object.verificationMethod,
      specifiedType: const FullType(
        CreateParentVerificationDtoVerificationMethodEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateParentVerificationDto object, {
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
    required CreateParentVerificationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'parent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.parentId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'verification_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateParentVerificationDtoVerificationMethodEnum,
                    ),
                  )
                  as CreateParentVerificationDtoVerificationMethodEnum;
          result.verificationMethod = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateParentVerificationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateParentVerificationDtoBuilder();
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

class CreateParentVerificationDtoVerificationMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'phone')
  static const CreateParentVerificationDtoVerificationMethodEnum phone =
      _$createParentVerificationDtoVerificationMethodEnum_phone;
  @BuiltValueEnumConst(wireName: r'email')
  static const CreateParentVerificationDtoVerificationMethodEnum email =
      _$createParentVerificationDtoVerificationMethodEnum_email;

  static Serializer<CreateParentVerificationDtoVerificationMethodEnum>
  get serializer =>
      _$createParentVerificationDtoVerificationMethodEnumSerializer;

  const CreateParentVerificationDtoVerificationMethodEnum._(String name)
    : super(name);

  static BuiltSet<CreateParentVerificationDtoVerificationMethodEnum>
  get values => _$createParentVerificationDtoVerificationMethodEnumValues;
  static CreateParentVerificationDtoVerificationMethodEnum valueOf(
    String name,
  ) => _$createParentVerificationDtoVerificationMethodEnumValueOf(name);
}
