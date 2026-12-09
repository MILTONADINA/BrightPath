//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_otp_dto.g.dart';

/// SendOtpDto
///
/// Properties:
/// * [parentId]
/// * [studentId]
/// * [method]
@BuiltValue()
abstract class SendOtpDto implements Built<SendOtpDto, SendOtpDtoBuilder> {
  @BuiltValueField(wireName: r'parent_id')
  String get parentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'method')
  SendOtpDtoMethodEnum get method;
  // enum methodEnum {  phone,  email,  };

  SendOtpDto._();

  factory SendOtpDto([void updates(SendOtpDtoBuilder b)]) = _$SendOtpDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendOtpDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SendOtpDto> get serializer => _$SendOtpDtoSerializer();
}

class _$SendOtpDtoSerializer implements PrimitiveSerializer<SendOtpDto> {
  @override
  final Iterable<Type> types = const [SendOtpDto, _$SendOtpDto];

  @override
  final String wireName = r'SendOtpDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendOtpDto object, {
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
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(SendOtpDtoMethodEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SendOtpDto object, {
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
    required SendOtpDtoBuilder result,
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
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SendOtpDtoMethodEnum),
                  )
                  as SendOtpDtoMethodEnum;
          result.method = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendOtpDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendOtpDtoBuilder();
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

class SendOtpDtoMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'phone')
  static const SendOtpDtoMethodEnum phone = _$sendOtpDtoMethodEnum_phone;
  @BuiltValueEnumConst(wireName: r'email')
  static const SendOtpDtoMethodEnum email = _$sendOtpDtoMethodEnum_email;

  static Serializer<SendOtpDtoMethodEnum> get serializer =>
      _$sendOtpDtoMethodEnumSerializer;

  const SendOtpDtoMethodEnum._(String name) : super(name);

  static BuiltSet<SendOtpDtoMethodEnum> get values =>
      _$sendOtpDtoMethodEnumValues;
  static SendOtpDtoMethodEnum valueOf(String name) =>
      _$sendOtpDtoMethodEnumValueOf(name);
}
